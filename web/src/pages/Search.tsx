import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import SearchBox from '../components/SearchBox'
import { Notice, Section } from '../components/ui'
import { api, ApiError, count, type SearchItem } from '../api'

export default function Search() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const [results, setResults] = useState<{ count: number; items: SearchItem[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (q.length < 2) return
    let live = true
    api
      .search(q)
      .then((d) => live && setResults({ count: d.count, items: d.results }))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [q])

  const loading = q.length >= 2 && !error && results === null
  return (
    <>
      <h1 className="page-title">Compare prices</h1>
      <SearchBox initial={q} />
      {q.length < 2 && <p className="muted">Type at least two letters, or a barcode.</p>}
      {error && <Notice tone="error">Search failed: {error}</Notice>}
      {loading && <p className="muted">Searching…</p>}
      {results && results.items.length === 0 && <p className="muted">Nothing found for “{q}”.</p>}
      {results && results.items.length > 0 && (
        <Section title={`${count(results.count)} matches`} note={results.count > results.items.length ? `Showing the first ${results.items.length}. Refine your search for more.` : undefined}>
          <ul className="results">
            {results.items.map((r) => (
              <li key={r.barcode}>
                <Link to={`/products/${r.barcode}`}>
                  <span className="result-name" dir="auto">{r.name || r.barcode}</span>
                  {r.manufacturer && (
                    <span className="result-meta" dir="auto">{r.manufacturer}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
