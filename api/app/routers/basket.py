"""Basket builder: price a shopping list at every store, and the best two-store split."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..bridge import data as D
from ..bridge import produce as P
from ..errors import upstream
from ..frames import records

router = APIRouter(prefix="/api", tags=["basket"])
MAX_ITEMS = 60


class BasketItem(BaseModel):
    kind: str = Field(pattern="^(product|produce)$")
    label: str = Field(min_length=1, max_length=120)
    qty: float = Field(default=1, gt=0, le=50)
    barcodes: list[int] = Field(default_factory=list, max_length=10)
    key: str | None = Field(default=None, max_length=60)


class BasketRequest(BaseModel):
    items: list[BasketItem] = Field(min_length=1, max_length=MAX_ITEMS)


@router.post("/basket")
def basket(req: BasketRequest) -> dict:
    products = [i for i in req.items if i.kind == "product"]
    for item in products:
        if not item.barcodes:
            raise HTTPException(status_code=400, detail=f"'{item.label}' has no barcode.")
    with upstream():
        barcodes = sorted({bc for item in products for bc in item.barcodes})
        prices = D.many_product_prices(barcodes)
        produce_std = P.main_basis(P.standard())
        payload = [
            {
                "id": idx,
                "label": item.label,
                "qty": item.qty,
                "kind": item.kind,
                "barcodes": item.barcodes,
                "key": item.key,
            }
            for idx, item in enumerate(req.items)
        ]
        res = D.compute_basket(payload, prices, produce_std)
        banners = D.banner_baskets(res.stores, res.typical_total)
        pairs = D.best_store_pairs(res, res.stores)
    stores = res.stores.sort_values("est_total") if not res.stores.empty else res.stores
    if not stores.empty:
        coords = D.stores_df()[["store_id", "lat", "lon", "dot_lat", "dot_lon"]].drop_duplicates("store_id")
        stores = stores.merge(coords, on="store_id", how="left")
    return {
        "items": records(res.items),
        "typical_total": round(float(res.typical_total), 2),
        "missing_barcodes": [bc for bc in barcodes if bc not in prices],
        "stores": records(stores.head(20)),
        "banners": records(banners),
        "pairs": records(pairs.head(10)),
    }
