# Supermarket2

Israel's grocery prices, in the open: one product, every chain, every store. A second
take on the Streamlit app in `~/funwithdata/supermarkets`, built as a proper web app.

- `api/`: FastAPI service. It talks to the Open Israeli Supermarkets API with a server-side
  token, shapes the answers, caches them for four hours, and serves the built web app.
- `web/`: React and TypeScript (Vite). Client-side routes, Hebrew-first text, dark palette
  carried over from the Streamlit app.

## Run it

Needs Python 3.11+ and Node 22+. The token is never committed.

```bash
python3.11 -m venv ~/venvs/supermarket2 && ~/venvs/supermarket2/bin/pip install -r api/requirements.txt
cd web && npm install && npm run build && cd ..
export OSM_API_TOKEN="<your token>"
~/venvs/supermarket2/bin/uvicorn app.main:app --app-dir api --port 8800
```

Open http://localhost:8800. For development with hot reload, run the API as above and
`npm run dev` in `web/` (http://localhost:5173 proxies `/api`).

Tests: `~/venvs/supermarket2/bin/python -m pytest -q api/tests` (the upstream is faked; no token needed).

## Routes

| Path | What it shows |
| --- | --- |
| `/` | Search, examples, coverage (chains, stores) |
| `/search?q=` | Name search results |
| `/products/{barcode}` | Price range, cheapest store anywhere, every chain's position and cheapest store |
| `/api/health`, `/api/chains`, `/api/search?q=`, `/api/products/{barcode}` | JSON |

## Not yet built (compared with the Streamlit app)

Price history, deals, season and exotic fruit, wholesale, the basket, the map views, and
the "who sells what" matrix. Add them as API endpoints plus pages, one at a time.

## Known differences

- "Stores publishing" counts every store in the feed. The Streamlit app leaves out feeds that
  have not updated in seven days, so its count is lower.
