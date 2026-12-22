"""Meat and cheese per kilo, banner by banner."""

from __future__ import annotations

import logging
import os
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, HTTPException, Query

from ..bridge import data as D
from ..bridge import meat_cheese as MC
from ..errors import upstream
from ..frames import records
from ..refresh import Keeper

router = APIRouter(prefix="/api", tags=["meat"])
log = logging.getLogger(__name__)


def _failed(barcode: int) -> bool:
    """Fetch one product's prices (into the data layer's cache). True only for a failure that may pass:
    a barcode the upstream does not have stays missing, and does not make the answer incomplete."""
    from osm_client import OSMError, OSMNotFound  # type: ignore[import-not-found]

    try:
        D.product_prices(barcode)
    except OSMNotFound:
        return False
    except OSMError as err:
        log.warning("prices for %s failed: %s", barcode, err)
        return True
    return False


def _build(aisle: str) -> tuple[dict, bool]:
    """(the answer, whether some products could not be priced)."""
    spec = MC.AISLES[aisle]
    # The searches are the same calls MC.load makes one after another; making them side by side
    # first only fills the data layer's cache. The searches are almost all of a cold build (the
    # upstream takes tens of seconds for each). Two words at a time, three pages each, fills the
    # client's cap of six upstream calls without queueing further ahead of other pages.
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(D.raw_search_items, spec["search"]))
    wanted = list(MC.find_products(spec["search"], spec["match"], spec["exclude"]))
    with ThreadPoolExecutor(6) as pool:
        partial = sum(pool.map(_failed, wanted)) > 0.1 * len(wanted)
    rows, products = MC.load(aisle)
    stores_meta = D.stores_df().drop_duplicates("store_id") if not rows.empty else None
    aisles = [{"key": k, "label": v["label"]} for k, v in MC.AISLES.items()]
    if rows.empty:
        return {"aisle": aisle, "aisles": aisles, "products_count": 0, "banners": [], "products": [], "towns": []}, partial
    idx = MC.banner_index(rows)
    stores = MC.store_index(rows).merge(
        stores_meta[["store_id", "city_en", "lat", "lon"]], on="store_id", how="left"
    )
    towns = (
        stores.dropna(subset=["lat", "lon"])
        .groupby("city_en", dropna=True)
        .agg(vs=("vs_typical", "mean"), stores=("store_id", "nunique"), lat=("lat", "mean"), lon=("lon", "mean"))
        .reset_index()
        .sort_values("stores", ascending=False)
    )
    return {
        "aisle": aisle,
        "aisles": aisles,
        "products_count": int(len(products)),
        "min_products": MC.MIN_PRODUCTS,
        "banners": records(idx),
        "products": records(products.head(500)),
        "towns": records(towns.head(400)),
    }, partial


# Building an aisle takes a minute or more from cold, so the answer is kept and rebuilt behind the
# reader. Set SUPERMARKETS2_CACHE_DIR to a folder of this app's own to keep it across restarts.
_DIR = os.environ.get("SUPERMARKETS2_CACHE_DIR", "").strip()
# The upstream can answer 504 on the big searches for hours. The page dates what it shows, so keep
# the last complete answer for three days rather than turning a bad day into an error.
KEEPER = Keeper(_build, max_stale=72 * 3600, directory=os.path.join(_DIR, "meat") if _DIR else None)


def warm() -> None:
    """Build every aisle once, so the first visitor does not wait."""
    for aisle in MC.AISLES:
        try:
            KEEPER.get(aisle)
        except Exception as err:
            log.warning("warming %s failed (%s: %s)", aisle, type(err).__name__, err)


@router.get("/meat")
def meat(aisle: str = Query("beef")) -> dict:
    if aisle not in MC.AISLES:
        raise HTTPException(status_code=400, detail=f"Unknown aisle. Use one of: {', '.join(MC.AISLES)}.")
    with upstream():
        return KEEPER.get(aisle)
