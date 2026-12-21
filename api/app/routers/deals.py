"""Bargains and current deals."""

from __future__ import annotations

from fastapi import APIRouter, Query

from ..bridge import catalog as C
from ..bridge import config
from ..bridge import data as D
from ..errors import upstream
from ..frames import records
from ..logic import hoods, places
from ..logic.deals import bargains

router = APIRouter(prefix="/api", tags=["deals"])


@router.get("/deals")
def deals(
    min_off: float = Query(10.0, ge=5, le=90),
    kind: str = Query("all", pattern="^(all|product|produce)$"),
    category: str | None = None,
    limit: int = Query(300, ge=1, le=2000),
    area: str | None = Query(None, max_length=40),
    hood: int | None = Query(None, ge=0),
) -> dict:
    with upstream():
        df = bargains(min_off)
        banners = C.banner_deals(min_off)
        promos = C.promo_deals()
    stores = D.stores_df()
    if area or hood is not None:
        hood_of = hoods.store_hoods() if hood is not None else {}
        df = places.filter_by_place(df, stores, area, hood, hood_of)
    coords = stores[["store_id", "lat", "lon", "dot_lat", "dot_lon"]].drop_duplicates("store_id").astype({"dot_lat": "float64", "dot_lon": "float64"})
    # The geocoded street address, where there is one, beats the feed's town-level dot.
    positions = hoods.store_positions() if getattr(config, "CACHE_DIR", "") else {}
    for i, sid in zip(coords.index, coords["store_id"]):
        if sid in positions:
            coords.loc[i, ["dot_lat", "dot_lon"]] = positions[sid]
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
