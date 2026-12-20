"""Meat and cheese per kilo, banner by banner."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..bridge import data as D
from ..bridge import meat_cheese as MC
from ..errors import upstream
from ..frames import records

router = APIRouter(prefix="/api", tags=["meat"])


@router.get("/meat")
def meat(aisle: str = Query("beef")) -> dict:
    if aisle not in MC.AISLES:
        raise HTTPException(status_code=400, detail=f"Unknown aisle. Use one of: {', '.join(MC.AISLES)}.")
    with upstream():
        rows, products = MC.load(aisle)
        stores_meta = D.stores_df().drop_duplicates("store_id")
    aisles = [{"key": k, "label": v["label"]} for k, v in MC.AISLES.items()]
    if rows.empty:
        return {"aisle": aisle, "aisles": aisles, "products_count": 0, "banners": [], "products": [], "towns": []}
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
    }
