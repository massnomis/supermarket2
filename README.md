# Supermarket2

Israel's grocery prices, in the open: one product, every chain, every store. A second
take on the Streamlit app in `~/funwithdata/supermarkets`, built as a proper web app.

- `api/`: FastAPI service. It talks to the Open Israeli Supermarkets API with a server-side
  token, shapes the answers, caches them for four hours, and serves the built web app.
- `web/`: React and TypeScript (Vite). Client-side routes, Hebrew-first text, dark palette
  carried over from the Streamlit app.

## Run it

Needs Python 3.11+ and Node 22+. Secrets are never committed.

The API reads the Streamlit app's data layer, so it needs a checkout of
[funwithdata/supermarkets](https://github.com/massnomis/funwithdata) and the cache that app keeps
current:

```bash
export SUPERMARKETS_SRC="$HOME/funwithdata/supermarkets"        # the Streamlit app's code
export SUPERMARKETS_CACHE_DIR="$HOME/Library/Application Support/supermarkets/cache"
export OSM_API_TOKEN="<your Open Israeli Supermarkets token>"
python3.11 -m venv ~/venvs/supermarket2 && ~/venvs/supermarket2/bin/pip install -r api/requirements.txt
cd web && npm install && npm run build && cd ..
~/venvs/supermarket2/bin/uvicorn app.main:app --app-dir api --port 8800
```

Open http://localhost:8800. For hot reload during development, run `npm run dev` in `web/`
(http://localhost:5173 proxies `/api` to port 8800).

The API never runs the data pipeline. Keep the Streamlit service (or its refresh jobs) running so the
cache stays current; this app only reads it.

Tests use a stub of the data layer and need no token or cache:
`~/venvs/supermarket2/bin/python -m pytest -q api/tests`. Map and place-search tests: `npm test` in `web/`.

## Pages

Every section of the Streamlit app has a page. Tables and bar or line charts replace the Streamlit
visuals; the maps and some charts are not built yet (see "Not yet" below).

| Section | Page | Status |
| --- | --- | --- |
| Prices | Overview (`/`) | Done |
| Prices | Compare prices (`/search`, `/products/{barcode}`) | Done: banners, towns, every store, deals on demand. Price-spread chart and map not yet. |
| Prices | Staples index (`/index`) | Done: table with bars as numbers. Diverging chart not yet. |
| Prices | Deals (`/deals`) | Done: bargains, banner deals, promotions. Featured cards and map not yet. |
| Prices | Price history (`/history`) | Done: shelf timelines from over.org.il, staples series. Tzrifin history is on the Wholesale page. |
| Produce & meat | In season (`/season`) | Done: items, typical and cheapest brand, item history, brands, varieties. Calendar chart not yet. |
| Produce & meat | Exotic fruit (`/exotic`) | Done: prices, chains, market markup, who carries what. Trend charts and store map not yet. |
| Produce & meat | Wholesale (`/wholesale`) | Done: latest survey, index, movers, shelf markup, item history. Board chart not yet. |
| Produce & meat | Meat & cheese (`/meat`) | Done: banner index, products, towns. Map not yet. |
| Shop & stores | Chains (`/chains`, `/chains/{brand}`) | Done: banners, towns list, staples index. Town map not yet. |
| Shop & stores | Store finder (`/stores`, `/stores/{id}`) | Done: filters, directory, store price and rank. Map and in-store search not yet. |
| Shop & stores | Who sells what (`/who-sells-what`) | Done: tiers, plain-language differences, aisle grid, store profiles |
| Shop & stores | Basket (`/basket`) | Done: list kept in the browser, store totals, banner totals, two-store split. Map not yet. |
| Data | Pipeline (`/pipeline`) | Done: status, stale feeds, feeds table. Timeline charts are unavailable: the upstream returns 403 for them. |

## Not yet

- Maps use OpenStreetMap street tiles from tile.openstreetmap.org, so the browser contacts that host.
  OSM's tile policy asks for light use; a busy public site should switch to a tile provider or a proxy.
- Charts that are still tables: staples and wholesale diverging bars, the season calendar, exotic trends.
- Two-store basket split shows raw fields; it needs proper labels.
- Testing: the API has stub-based tests (`api/tests`). The web app has no browser tests yet.

## API

| Path | What it returns |
| --- | --- |
| `GET /api/overview` | Coverage counts and pipeline status |
| `GET /api/search?q=` | Product name search |
| `GET /api/products/{barcode}` | Price per banner and store, typical price |
| `GET /api/products/{barcode}/deals` | Current promotions for the product |
| `GET /api/stores/{id}/price?barcode=` | One store's price for a product and its rank |
| `GET /api/index?min_stores=` | Staples index per banner |
| `GET /api/deals?min_off=&kind=` | Bargains, banner deals, promotions |
| `GET /api/brands`, `GET /api/brands/{brand}` | Chains and their banners, towns, index |
| `GET /api/stores?town=&brand=&q=` | Store directory |
| `GET /api/pipeline` | Feed freshness and processing status |
| `GET /api/health` | Liveness |
