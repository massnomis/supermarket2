import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError, money, type Product as ProductData } from '../api'

export default function Product() {
  const { barcode = '' } = useParams()
  const [data, setData] = useState<ProductData | null>(null)
  const [error, setError] = useState<{ status: number; message: string } | null>(null)

  useEffect(() => {
    setData(null)
    setError(null)
    let live = true
    api
      .product(barcode)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError({ status: e.status, message: e.message }))
    return () => {
      live = false
    }
  }, [barcode])

  if (error) {
    return (
      <div className="notice" role="alert">
        <h1 className="page-title">Couldn't show this product</h1>
        <p>{error.status === 404 ? 'No chain has published a price for this barcode.' : error.message}</p>
        <p>
          <Link to="/search">Search by name instead</Link>
        </p>
      </div>
    )
  }
  if (!data) return <p className="muted">Loading prices…</p>

  return (
    <article>
      <Link to="/search" className="back">
        ← Back to search
      </Link>
      <header className="product-head">
        <p className="eyebrow">Barcode {data.barcode}</p>
        <h1 className="page-title" dir="auto">
          {data.name || data.barcode}
        </h1>
        {data.manufacturer && (
          <p className="muted" dir="auto">
            {data.manufacturer}
          </p>
        )}
      </header>

      <section className="stats" aria-label="Price range">
        <Stat label="Lowest price" value={money(data.stats.min)} tone="good" />
        <Stat label="Typical price" value={money(data.stats.avg)} />
        <Stat label="Highest price" value={money(data.stats.max)} tone="bad" />
        <Stat label="Stores" value={(data.stats.stores ?? 0).toLocaleString('en')} />
      </section>

      {data.cheapest && (
        <p className="callout">
          Cheapest right now: <strong>{money(data.cheapest.price)}</strong> at{' '}
          <span dir="auto">{data.cheapest.chain}</span>
          {data.cheapest.name && (
            <>
              {' · '}
              <span dir="auto">{data.cheapest.name}</span>
            </>
          )}
          {data.cheapest.city && data.cheapest.city !== data.cheapest.name && (
            <>
              {', '}
              <span dir="auto">{data.cheapest.city}</span>
            </>
          )}
          {data.cheapest.on_sale && <span className="tag">on sale</span>}
        </p>
      )}

      <h2>Chains, cheapest first</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Chain</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col" className="num">Typical</th>
              <th scope="col" className="num">Range</th>
              <th scope="col">Cheapest store</th>
            </tr>
          </thead>
          <tbody>
            {data.chains.map((c) => (
              <tr key={`${c.code}-${c.name}`}>
                <th scope="row" dir="auto">{c.name}</th>
                <td className="num">{c.stores}</td>
                <td className="num">{money(c.avg)}</td>
                <td className="num">
                  {money(c.min)} – {money(c.max)}
                </td>
                <td dir="auto">
                  {c.cheapest_store ? (
                    <>
                      {money(c.cheapest_store.price)}
                      {c.cheapest_store.name && ' · '}
                      <span dir="auto">{c.cheapest_store.name}</span>
                      {c.cheapest_store.city && c.cheapest_store.city !== c.cheapest_store.name && (
                        <>
                          {', '}
                          <span dir="auto">{c.cheapest_store.city}</span>
                        </>
                      )}
                    </>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        Prices are the chains' own current listings. A chain's typical price is the average across
        its stores.
      </p>
    </article>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}
