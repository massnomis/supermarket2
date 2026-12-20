"""Supermarket2 API: JSON for the web app. Run with:  uvicorn app.main:app --port 8800"""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .cache import TTLCache
from .osm import OSMClient, UpstreamError, shape_chains, shape_product, shape_search_item

BARCODE = re.compile(r"^\d{8,14}$")
WEB_DIST = Path(__file__).resolve().parents[2] / "web" / "dist"

app = FastAPI(title="Supermarket2 API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

_cache = TTLCache(ttl_seconds=4 * 3600)


@lru_cache(maxsize=1)
def client() -> OSMClient:
    return OSMClient()


def _upstream(fn):
    """Turn upstream failures into a clear 502 instead of a 500 stack trace."""
    try:
        return fn()
    except UpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/chains")
def chains() -> dict:
    raw = _cache.get_or_load(("chains",), lambda: _upstream(lambda: client().chains()))
    items = shape_chains(raw)
    return {"count": len(items), "chains": items}


@app.get("/api/search")
def search(q: str = Query(..., min_length=2, max_length=80), limit: int = Query(20, ge=1, le=50)):
    q = q.strip()
    if BARCODE.match(q):
        raise HTTPException(status_code=400, detail="search by name; use /api/products/{barcode}")
    items = _cache.get_or_load(
        ("search", q, limit), lambda: _upstream(lambda: client().search(q, limit))
    )
    return {"query": q, "results": [shape_search_item(i) for i in items]}


@app.get("/api/products/{barcode}")
def product(barcode: str) -> dict:
    if not BARCODE.match(barcode):
        raise HTTPException(status_code=400, detail="barcode must be 8 to 14 digits")

    def load() -> dict:
        cross = _upstream(lambda: client().cross_chain(barcode))
        if cross is None:
            raise HTTPException(status_code=404, detail="no prices for this barcode")
        meta = _upstream(lambda: client().barcode(barcode))
        return shape_product(barcode, meta, cross)

    return _cache.get_or_load(("product", barcode), load)


if WEB_DIST.is_dir():
    # Serve the built web app from the same origin. Unknown /api paths stay JSON 404s;
    # any other path gets the app shell so client-side routes such as /products/… load.
    _root = WEB_DIST.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def web(path: str):
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="not found")
        candidate = (_root / path).resolve()
        if path and candidate.is_file() and _root in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_root / "index.html")
