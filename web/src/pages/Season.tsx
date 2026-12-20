import { useEffect, useState } from 'react'
import { Line, Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, money, pct, type Json } from '../api'
import MapView from '../components/MapView'
import { pointOf, priceColor } from '../geo'

type Data = Awaited<ReturnType<typeof api.season>>
type Detail = Awaited<ReturnType<typeof api.seasonItem>>

const KINDS = [
  { value: 'fruit', label: 'Fruit' },
  { value: 'veg', label: 'Vegetables' },
  { value: 'both', label: 'Both' },
]

export default function Season() {
  const [kind, setKind] = useState('fruit')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    setError(null)
    api
      .season(kind)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [kind])

  useEffect(() => {
    if (!key) return
    let live = true
    setDetail(null)
    api
      .seasonItem(key)
      .then((d) => live && setDetail(d))
      .catch(() => live && setDetail(null))
    return () => {
      live = false
    }
  }, [key])

  return (
    <>
      <h1 className="page-title">In season</h1>
      <p className="lede">
        What's cheap in the produce aisle right now. Fresh fruit and vegetables priced per kilo at every store. A crop in
        season is plentiful, so its price is low and falling.
      </p>
      <fieldset className="segmented">
        <legend className="visually-hidden">Show</legend>
        {KINDS.map((k) => (
          <label key={k.value}>
            <input type="radio" name="kind" checked={kind === k.value} onChange={() => setKind(k.value)} /> {k.label}
          </label>
        ))}
      </fieldset>
      {error && <Notice tone="error">Couldn't load produce prices: {error}</Notice>}
      {!data && !error && <Loading what="produce prices" />}
      {data && !data.ready && <Notice>{data.message}</Notice>}
      {data && data.ready && (
        <>
          <Stats>
            {data.cheapest_kg && (
              <Stat
                label={`Cheapest per kg this ${data.month}`}
                value={`${money(Number(data.cheapest_kg.typical))}/kg`}
                tone="good"
                hint={`${String(data.cheapest_kg.emoji ?? '')} ${String(data.cheapest_kg.item)}`}
              />
            )}
            {data.biggest_drop && (
              <Stat
                label="Most price cuts, last 3 weeks"
                value={count(Number(data.biggest_drop.cuts_21d))}
                hint={`${String(data.biggest_drop.emoji ?? '')} ${String(data.biggest_drop.item)}`}
              />
            )}
            <Stat label="Items falling sharply" value={count(data.falling_count)} hint="Down 30% or more over recent weeks" />
            <Stat label="Items listed" value={count(data.items.length)} />
          </Stats>

          <Section title="Items" note="Typical price is the median across stores. Select an item for its history and brands.">
            <Table label="Produce items">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">Typical</th>
                  <th scope="col" className="num">Cheapest brand</th>
                  <th scope="col" className="num">Stores</th>
                  <th scope="col">Months</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((it) => (
                  <tr key={String(it.key)} onClick={() => setKey(String(it.key))} className="clickable">
                    <th scope="row">
                      <button type="button" className="link-button" onClick={() => setKey(String(it.key))}>
                        {String(it.emoji ?? '')} {String(it.item)}
                      </button>
                      {it.in_season === true && it.year_round !== true && <span className="tag">in season</span>}
                    </th>
                    <td className="num">{money(Number(it.typical))} <span className="muted small">/{String(it.basis)}</span></td>
                    <td className="num">
                      {money(Number(it.cheapest_brand_price))} <span className="muted small" dir="auto">{String(it.cheapest_brand)}</span>
                    </td>
                    <td className="num">{count(Number(it.stores))}</td>
                    <td className="small">{it.year_round === true ? 'All year' : (it.months as string[]).join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>

          {key && (
            <Section title={detail ? String(detail.item.item) : 'Loading…'}>
              {!detail && <Loading what="this item" />}
              {detail && (
                <>
                  <Line
                    label={`Typical price history for ${String(detail.item.item)}`}
                    points={detail.history.map((h) => ({ x: String(h.date).slice(0, 10), y: Number(h.typical) })).filter((p) => Number.isFinite(p.y))}
                    format={(v) => money(v)}
                  />
                  <ItemMap rows={detail.map as Json[]} />
                  <h3>By brand</h3>
                  <Table label="By brand">
                    <thead>
                      <tr>
                        <th scope="col">Brand</th>
                        <th scope="col" className="num">Price</th>
                        <th scope="col" className="num">Vs typical</th>
                        <th scope="col" className="num">Stores</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.brands.map((b, i) => (
                        <tr key={`${String(b.brand)}-${i}`}>
                          <th scope="row" dir="auto">{String(b.brand)}</th>
                          <td className="num">{money(Number(b.price))}</td>
                          <td className={`num ${Number(b.vs_typical) < 0 ? 'good-text' : 'bad-text'}`}>{pct(Number(b.vs_typical))}</td>
                          <td className="num">{count(Number(b.stores))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {detail.varieties.length > 0 && (
                    <>
                      <h3>Varieties</h3>
                      <VarietyTable rows={detail.varieties as Json[]} />
                    </>
                  )}
                </>
              )}
            </Section>
          )}
        </>
      )}
    </>
  )
}

function VarietyTable({ rows }: { rows: Json[] }) {
  return (
    <Table label="Varieties">
      <thead>
        <tr>
          <th scope="col">Variety</th>
          <th scope="col">Brand</th>
          <th scope="col" className="num">Price</th>
          <th scope="col" className="num">Stores</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <th scope="row" dir="auto">{String(r.name)}</th>
            <td dir="auto">{String(r.brand)}</td>
            <td className="num">{money(Number(r.price))}</td>
            <td className="num">{count(Number(r.stores))}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

export function ItemMap({ rows }: { rows: Json[] }) {
  const priced = rows.flatMap((r) => {
    const p = pointOf(r)
    return p ? [{ p, price: Number(r.price), r }] : []
  })
  if (priced.length === 0) return null
  const lo = Math.min(...priced.map((x) => x.price))
  const hi = Math.max(...priced.map((x) => x.price))
  const span = hi - lo || 1
  return (
    <MapView
      label="Stores by price for this item"
      dots={priced.map((x) => ({
        lat: x.p.lat,
        lon: x.p.lon,
        radius: 2.4,
        color: priceColor((x.price - lo) / span),
        title: `${String(x.r.banner)} · ${String(x.r.store_name)}: ${money(x.price)}`,
      }))}
      legend={<span className="small">{money(lo)} <span className="legend-bar" style={{ background: 'linear-gradient(90deg, #4ccb7a, #6b6b6b, #e5484d)' }} /> {money(hi)}</span>}
    />
  )
}
