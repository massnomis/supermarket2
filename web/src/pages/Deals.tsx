import { useEffect, useState } from 'react'
import { Loading, Notice, Section, Table } from '../components/ui'
import { api, ApiError, money, pct, count, when, type Deal } from '../api'
import MapView from '../components/MapView'
import { pointOf, priceColor } from '../geo'

const KINDS = [
  { value: 'all', label: 'Everything' },
  { value: 'product', label: 'Packaged goods' },
  { value: 'produce', label: 'Produce' },
]

export default function Deals() {
  const [minOff, setMinOff] = useState(20)
  const [kind, setKind] = useState('all')
  const [data, setData] = useState<{ count: number; deals: Deal[]; banner_deals: unknown[]; promos: unknown[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    setError(null)
    api
      .deals(minOff, kind)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [minOff, kind])

  return (
    <>
      <h1 className="page-title">Deals</h1>
      <p className="lede">
        Store prices far under the typical price that at least two other stores back up. A lone price that low is more
        often a typo than a bargain, so it is left out.
      </p>
      <div className="controls">
        <label>
          Discount at least{' '}
          <select value={minOff} onChange={(e) => setMinOff(Number(e.target.value))}>
            {[10, 20, 30, 40, 50].map((v) => (
              <option key={v} value={v}>
                {v}%
              </option>
            ))}
          </select>
        </label>
        <label>
          Show{' '}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <Notice tone="error">Couldn't load deals: {error}</Notice>}
      {!data && !error && <Loading what="deals" />}
      {data && (
        <Section title={`${count(data.count)} bargains`}>
          <MapView
            label="Where the bargains are"
            dots={data.deals.slice(0, 300).flatMap((d) => {
              const p = pointOf(d as unknown as Record<string, unknown>)
              return p
                ? [{ lat: p.lat, lon: p.lon, radius: 2.6, color: priceColor(1 - Math.min(1, d.off / 60)), title: `${d.banner} · ${d.store_name}: ${money(d.price)} (${pct(-d.off)})` }]
                : []
            })}
            legend={<span className="small">Greener = deeper discount (greyest at about 0% off the typical price)</span>}
          />
          {data.deals.length === 0 ? (
            <p className="muted">No bargains at this level right now.</p>
          ) : (
            <Table label="Bargains">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="num">Price</th>
                  <th scope="col" className="num">Typical</th>
                  <th scope="col" className="num">Off</th>
                  <th scope="col">Where</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {data.deals.slice(0, 300).map((d, i) => (
                  <tr key={`${d.barcode}-${d.store_name}-${i}`}>
                    <th scope="row" dir="auto">
                      {d.name_en || d.name}
                      <span className="muted small"> {d.unit}</span>
                    </th>
                    <td className="num">{money(d.price)}</td>
                    <td className="num">{money(d.typical)}</td>
                    <td className="num good-text">{pct(-d.off)}</td>
                    <td dir="auto">
                      {d.banner} · {d.store_name}
                      {d.city_en && <span className="muted">, {d.city_en}</span>}
                    </td>
                    <td className="small">{when(d.updated)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Section>
      )}
    </>
  )
}
