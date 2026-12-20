import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import SearchBox from '../components/SearchBox'
import { api, ApiError, type SearchItem } from '../api'

export default function Search() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const [results, setResults] = useState<SearchItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setResults(null)
    setError(null)
    if (q.length < 2) return
    let live = true
    api
      .search(q)
      .then((d) => live && setResults(d.results))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [q])

  return (
    <>
      <h1 className="page-title">Find a product</h1>
      <SearchBox initial={q} />
      {q.length < 2 && <p className="muted">Type at least two letters, or a barcode.</p>}
      {error && (
        <p role="alert" className="notice">
          Search failed: {error}
        </p>
      )}
      {q.length >= 2 && !error && results === null && <p className="muted">Searching…</p>}
      {results && results.length === 0 && <p className="muted">Nothing found for “{q}”.</p>}
      {results && results.length > 0 && (
        <>
          <p className="muted">{results.length} matches. Pick one to compare prices.</p>
          <ul className="results">
            {results.map((r) => (
              <li key={r.barcode}>
                <Link to={`/products/${r.barcode}`}>
                  <span className="result-name" dir="auto">
                    {r.name || r.barcode}
                  </span>
                  {r.manufacturer && (
                    <span className="result-meta" dir="auto">
                      {r.manufacturer}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
