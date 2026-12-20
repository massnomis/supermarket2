"""Client for the Open Israeli Supermarkets API.

The token is read from the OSM_API_TOKEN environment variable and sent only to that API.
Responses are shaped here so the rest of the app never sees raw upstream structure.
"""

from __future__ import annotations

import os
from typing import Any

import httpx

API_BASE = os.environ.get("OSM_API_BASE", "https://data.openisraelisupermarkets.co.il")


class UpstreamError(RuntimeError):
    """The upstream API failed or returned an unexpected answer."""


class OSMClient:
    def __init__(self, token: str | None = None, base: str = API_BASE, transport=None):
        token = (token if token is not None else os.environ.get("OSM_API_TOKEN", "")).strip()
        if not token:
            raise UpstreamError("OSM_API_TOKEN is not set")
        self._http = httpx.Client(
            base_url=base.rstrip("/"),
            headers={"Authorization": f"Bearer {token}", "User-Agent": "supermarket2"},
            timeout=httpx.Timeout(connect=10.0, read=30.0, write=10.0, pool=10.0),
            transport=transport,
        )

    def get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        clean = {k: v for k, v in (params or {}).items() if v is not None}
        try:
            r = self._http.get(path, params=clean)
        except httpx.HTTPError as exc:
            raise UpstreamError(f"network error: {exc.__class__.__name__}") from exc
        if r.status_code == 404:
            return None
        if r.status_code != 200:
            raise UpstreamError(f"upstream returned HTTP {r.status_code}")
        try:
            return r.json()
        except ValueError as exc:
            raise UpstreamError("upstream sent a non-JSON answer") from exc

    def search(self, query: str, limit: int = 20) -> list[dict]:
        data = self.get("/products/search", {"query": query, "limit": limit}) or {}
        return data.get("items", [])

    def barcode(self, barcode: str) -> dict | None:
        data = self.get(f"/products/barcode/{barcode}") or {}
        return data.get("product")

    def cross_chain(self, barcode: str) -> dict | None:
        return self.get(
            f"/analytics/price-comparison/cross-chain/{barcode}", {"current_only": "true"}
        )

    def chains(self) -> list[dict]:
        data = self.get("/chains/", {"includeStats": "true"}) or {}
        return data.get("chains", [])


def shape_product(barcode: str, product: dict | None, cross: dict | None) -> dict:
    """The product page's data: identity, overall range, the cheapest store anywhere, and
    each chain's position."""
    cross = cross or {}
    meta = product or {}
    stats = cross.get("overallStatistics") or {}
    chains = []
    for c in cross.get("chainComparison") or []:
        stores = [s for s in (c.get("storePrices") or []) if s.get("totalPrice") is not None]
        cheapest = min(stores, key=lambda s: s["totalPrice"], default=None)
        priciest = max(stores, key=lambda s: s["totalPrice"], default=None)
        chains.append(
            {
                "id": c.get("chainId"),
                "name": clean_text(c.get("chainName")) or clean_text(c.get("chainCode")),
                "code": str(c.get("chainCode") or ""),
                "stores": c.get("storeCount") or len(stores),
                # Range comes from the stores: the feed's chain-level min and max disagree
                # with its own store prices for some chains, so they are not used.
                "min": cheapest["totalPrice"] if cheapest else None,
                "max": priciest["totalPrice"] if priciest else None,
                "avg": _round(c.get("avgPrice")),
                "cheapest_store": _store(cheapest),
            }
        )
    chains.sort(key=lambda c: c["avg"] if c["avg"] is not None else 1e9)
    best = min(
        (c for c in chains if c["cheapest_store"]),
        key=lambda c: c["cheapest_store"]["price"],
        default=None,
    )
    return {
        "barcode": str(barcode),
        # The price comparison's name is the cleaner one; the barcode record often carries
        # junk such as "{80ג" and a wrong unit, so its unit is not used.
        "name": clean_text(cross.get("productName")) or clean_text(meta.get("productName")),
        "manufacturer": clean_text(meta.get("manufacturerOrImporterName"))
        or clean_text(cross.get("manufacturer")),
        "stats": {
            "min": stats.get("minPrice"),
            "max": stats.get("maxPrice"),
            "avg": _round(stats.get("avgPrice")),
            "stores": stats.get("totalStores"),
            "chains": stats.get("totalChains"),
        },
        "cheapest": ({"chain": best["name"], **best["cheapest_store"]} if best else None),
        "chains": chains,
    }


def _store(store: dict | None) -> dict | None:
    if not store:
        return None
    return {
        "name": clean_text(store.get("storeName")),
        "city": clean_text(store.get("city")),
        "price": store.get("totalPrice"),
        "on_sale": bool(store.get("isOnSale")),
    }


def shape_chains(raw: list[dict]) -> list[dict]:
    """Chains with their store counts. The feed wraps each chain in {chain, statistics}."""
    out = []
    for entry in raw:
        chain = entry.get("chain") or {}
        stats = entry.get("statistics") or {}
        name = clean_text(chain.get("chainName"))
        code = str(chain.get("chainCode") or "")
        out.append(
            {
                "id": chain.get("id"),
                "name": name or code,
                "code": code,
                "stores": stats.get("storeCount") or chain.get("storeCount") or 0,
            }
        )
    out.sort(key=lambda c: (-c["stores"], c["name"]))
    return out


def clean_text(value: object) -> str:
    """Upstream uses '' and "" as placeholders for missing names."""
    text = str(value or "").strip()
    return "" if text in {"", "''", '""', "-", "0"} else text


def shape_search_item(item: dict) -> dict:
    return {
        "barcode": str(item.get("productBarcode") or ""),
        "name": clean_text(item.get("productName")),
        "manufacturer": clean_text(item.get("manufacturerOrImporterName")),
    }


def _round(value: float | None) -> float | None:
    return None if value is None else round(float(value), 2)
