"""Bargains and current deals."""

from __future__ import annotations

from fastapi import APIRouter, Query

from ..bridge import catalog as C
from ..bridge import data as D
from ..errors import upstream
from ..frames import records
from ..logic.deals import bargains

router = APIRouter(prefix="/api", tags=["deals"])


@router.get("/deals")
def deals(
    min_off: float = Query(10.0, ge=5, le=90),
    kind: str = Query("all", pattern="^(all|product|produce)$"),
    category: str | None = None,
    limit: int = Query(300, ge=1, le=2000),
) -> dict:
    with upstream():
        df = bargains(min_off)
        banners = C.banner_deals(min_off)
        promos = C.promo_deals()
    coords = D.stores_df()[["store_id", "lat", "lon", "dot_lat", "dot_lon"]].drop_duplicates("store_id")
    df = df.merge(coords, on="store_id", how="left")
    if kind != "all":
        df = df[df["kind"] == kind]
    if category:
        df = df[df["category"] == category]
    return {
        "count": int(len(df)),
        "min_off": min_off,
        "deals": records(df.head(limit), ["barcode", "name", "name_en", "category", "price", "typical", "off",
                                          "save", "banner", "store_name", "city_en", "city", "unit", "kind", "updated",
                                          "store_id", "dot_lat", "dot_lon", "lat", "lon"]),
        "banner_deals": records(banners.head(200)),
        "promos": records(promos.head(200)),
    }
