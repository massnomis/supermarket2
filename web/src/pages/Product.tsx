import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Bars, Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import MapView from '../components/MapView'
import { pointOf, priceColor } from '../geo'
import { api, ApiError, count, money, pct, type Product as ProductData } from '../api'

export default function Product() {
  const { barcode = '' } = useParams()
  const [data, setData] = useState<ProductData | null>(null)
  const [error, setError] = useState<{ status: number; message: string } | null>(null)
  const [deals, setDeals] = useState<{ deals: Record<string, unknown>[] } | null>(null)
  const [dealsError, setDealsError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    setError(null)
    setDeals(null)
    setDealsError(null)
    api
      .product(barcode)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError({ status: e.status, message: e.message }))
    return () => {
      live = false
    }
  }, [barcode])

  const towns = useMemo(() => {
    if (!data) return []
    const map = new Map<string, { label: string; value: number; min: number }>()
    for (const s of data.stores) {
      const key = s.city_en || s.city_key || '—'
      const cur = map.get(key)
      if (!cur) map.set(key, { label: key, value: 1, min: s.price })
      else {
        cur.value += 1
        cur.min = Math.min(cur.min, s.price)
      }
    }
    return [...map.values()].sort((a, b) => b.value - a.value).slice(0, 15)
  }, [data])

  if (error) {
    return (
      <Notice tone="error">
        <strong>Couldn't show this product.</strong>{' '}
        {error.status === 404 ? 'No chain has published a price for this barcode.' : error.message}{' '}
        <Link to="/search">Search by name instead</Link>
      </Notice>
    )
  }
  if (!data) return <Loading what="prices" />

  const loadDeals = () => {
    setDealsError(null)
    api
      .productDeals(barcode)
      .then((d) => setDeals(d))
      .catch((e: ApiError) => setDealsError(e.message))
  }

  return (
    <article>
      <Link to="/search" className="back">← Back to search</Link>
      <header className="product-head">
        <p className="eyebrow">Barcode {data.barcode}</p>
        <h1 className="page-title" dir="auto">{data.name || data.barcode}</h1>
        {data.manufacturer && <p className="muted" dir="auto">{data.manufacturer}</p>}
      </header>

      <Stats>
        <Stat label="Lowest price" value={money(data.stats.min)} tone="good" />
        <Stat label="Typical price" value={money(data.stats.typical)} hint="median across stores" />
        <Stat label="Highest price" value={money(data.stats.max)} tone="bad" />
        <Stat label="Stores" value={count(data.stats.stores)} hint={`${data.stats.banners} banners`} />
      </Stats>

      <p className="callout">
        Cheapest right now: <strong>{money(data.cheapest.price)}</strong> at{' '}
        <span dir="auto">{data.cheapest.banner}</span>, <span dir="auto">{data.cheapest.store}</span>
        {data.cheapest.city && (
          <>
            {' '}· <span dir="auto">{data.cheapest.city}</span>
          </>
        )}
      </p>

      <Section title="Banners, cheapest first">
        <Table label="Banners">
          <thead>
            <tr>
              <th scope="col">Banner</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col" className="num">Median</th>
              <th scope="col" className="num">Range</th>
              <th scope="col" className="num">Vs typical</th>
            </tr>
          </thead>
          <tbody>
            {data.banners.map((b) => (
              <tr key={b.banner}>
                <th scope="row" dir="auto">
                  <Link to={`/chains/${encodeURIComponent(b.brand)}`}>{b.banner}</Link>
                </th>
                <td className="num">{count(b.stores)}</td>
                <td className="num">{money(b.median)}</td>
                <td className="num">{money(b.min)} – {money(b.max)}</td>
                <td className="num">{pct(b.vs_typical)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      <Section title="Map of prices" note="Each dot is a store, green cheapest to red dearest.">
        <ProductMap stores={data.stores} />
      </Section>

      <Section title="Towns with the most stores" note="How many of this product's stores each town has.">
        <Bars rows={towns} format={(v) => count(v)} />
      </Section>

      <Section title="Deals on this product" note="Current promotions, checked banner by banner. This takes a little longer.">
        {!deals && !dealsError && (
          <button type="button" className="secondary" onClick={loadDeals}>
            Check deals
          </button>
        )}
        {dealsError && <Notice tone="error">Couldn't check deals: {dealsError}</Notice>}
        {deals && deals.deals.length === 0 && <p className="muted">No current deals on this product.</p>}
        {deals && deals.deals.length > 0 && (
          <Table label="Deals">
            <thead>
              <tr>
                <th scope="col">Banner</th>
                <th scope="col">Deal</th>
              </tr>
            </thead>
            <tbody>
              {deals.deals.slice(0, 100).map((d, i) => (
                <tr key={i}>
                  <td dir="auto">{String(d.banner ?? '')}</td>
                  <td dir="auto">{String(d.description ?? d.text ?? '')}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Section>

      <Section title="Every store" note="Sorted by price. Open a store to see its shelf and how this price ranks.">
        <Table label="Every store">
          <thead>
            <tr>
              <th scope="col" className="num">Price</th>
              <th scope="col">Store</th>
              <th scope="col">Banner</th>
              <th scope="col">Town</th>
            </tr>
          </thead>
          <tbody>
            {data.stores.slice(0, 500).map((s) => (
              <tr key={s.store_id}>
                <td className="num">{money(s.price)}</td>
                <td dir="auto">
                  <Link to={`/stores/${encodeURIComponent(s.store_id)}?barcode=${data.barcode}`}>{s.store_name}</Link>
                </td>
                <td dir="auto">{s.banner}</td>
                <td dir="auto">{s.city_en || s.city_key}</td>
              </tr>
            ))}
          </tbody>
        </Table>
        {data.stores.length > 500 && <p className="muted small">Showing the cheapest 500 of {count(data.stores.length)} stores.</p>}
      </Section>
    </article>
  )
}

function ProductMap({ stores }: { stores: ProductData['stores'] }) {
  const priced = stores.filter((s) => pointOf(s as unknown as Record<string, unknown>))
  const lo = Math.min(...priced.map((s) => s.price))
  const hi = Math.max(...priced.map((s) => s.price))
  const span = hi - lo || 1
  const dots = priced.map((s) => {
    const p = pointOf(s as unknown as Record<string, unknown>)!
    return {
      lat: p.lat,
      lon: p.lon,
      radius: 2.6,
      color: priceColor((s.price - lo) / span),
      title: `${s.banner} · ${s.store_name} · ${money(s.price)}`,
    }
  })
  return (
    <MapView
      label="Stores by price"
      dots={dots}
      legend={<span className="small">{money(lo)} <span className="legend-bar" style={{ background: 'linear-gradient(90deg, #4ccb7a, #6b6b6b, #e5484d)' }} /> {money(hi)}</span>}
    />
  )
}
