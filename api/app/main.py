"""supermarket2 API: Israeli grocery prices, read from the Streamlit app's data layer.

Set SUPERMARKETS_SRC (checkout of funwithdata/supermarkets) and OSM_API_TOKEN, and
SUPERMARKETS_CACHE_DIR to the same cache folder the Streamlit app keeps current.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .bridge import data  # noqa: F401  (loads the data layer; fails fast if misconfigured)
from .routers import assortment, basket, chains, deals, exotic, history, index, maps, meat, overview, pipeline, products, season, wholesale

app = FastAPI(title="supermarket2 API", version="0.2.0")
# Compress JSON and the map outlines (about 0.5 MB raw) for clients that accept gzip.
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

for module in (overview, products, chains, pipeline, index, deals, meat, assortment, wholesale, season, exotic, basket, history, maps):
    app.include_router(module.router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


WEB_DIST = Path(__file__).resolve().parents[2] / "web" / "dist"
if WEB_DIST.is_dir():
    _root = WEB_DIST.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def web(path: str):
        if path.startswith("api/"):
            return JSONResponse({"detail": "not found"}, status_code=404)
        candidate = (_root / path).resolve()
        if path and candidate.is_file() and _root in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_root / "index.html")
