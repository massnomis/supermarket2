import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, money, type Json } from '../api'
import MapView from '../components/MapView'
import LocationPicker from '../components/LocationPicker'
import { findHood, findTown, usePlaces } from '../places'
import { pointOf, priceColor } from '../geo'

type BasketLine = { kind: 'product' | 'produce'; label: string; qty: number; barcodes: number[]; key?: string }
type Result = Awaited<ReturnType<typeof api.basket>>

const STORAGE = 'supermarket2.basket'

function load(): BasketLine[] {
  try {
    const raw = localStorage.getItem(STORAGE)
    return raw ? (JSON.parse(raw) as BasketLine[]) : []
  } catch {
    return []
  }
}

export default function Basket() {
  const [lines, setLines] = useState<BasketLine[]>(load)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ barcode: string; name: string }[]>([])
  const [produce, setProduce] = useState<{ key: string; item: string }[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [area, setArea] = useState<string | null>(null)
  const [hood, setHood] = useState<number | null>(null)
  const places = usePlaces()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(lines))
  }, [lines])

  useEffect(() => {
    api
      .season('both')
      .then((d) => d.ready && setProduce(d.items.map((i) => ({ key: String(i.key), item: String(i.item) }))))
      .catch(() => setProduce([]))
  }, [])

  useEffect(() => {
    const term = query.trim()
    if (term.length < 2 || /^\d{8,14}$/.test(term)) {
      setFound([])
      return
    }
    const id = setTimeout(() => {
      api
        .search(term)
        .then((d) => setFound(d.results.slice(0, 8).map((r) => ({ barcode: r.barcode, name: r.name }))))
        .catch(() => setFound([]))
    }, 300)
    return () => clearTimeout(id)
  }, [query])

  const add = (line: BasketLine) => {
    setResult(null)
    setLines((cur) => [...cur, line])
  }
  const setQty = (i: number, qty: number) =>
    setLines((cur) => cur.map((l, j) => (j === i ? { ...l, qty } : l)))
  const remove = (i: number) => {
    setResult(null)
    setLines((cur) => cur.filter((_, j) => j !== i))
  }

  // Prices the basket at every store. With an area, the result also lists that town's stores.
  const compare = (pick: string | null = area, pickHood: number | null = hood) => {
    setBusy(true)
    setError(null)
    api
      .basket(lines, pick, pickHood)
      .then((r) => {
        setResult(r)
        setArea(r.area)
        setHood(r.hood)
      })
      .catch((e: ApiError) => setError(e.message))
      .finally(() => setBusy(false))
  }

  // The location picked at the top, on a map or in the lists under it: one state for all of them.
  const stocked = useMemo(() => places.filter((p) => p.stores > 0), [places])
  const place = (hood !== null ? findHood(places, hood) : area ? findTown(places, area) : undefined) ?? null
  const choose = (pickArea: string | null, pickHood: number | null) => {
    setArea(pickArea)
    setHood(pickHood)
    if (result && lines.length > 0) compare(pickArea, pickHood)
  }

  const totalItems = useMemo(() => lines.reduce((n, l) => n + l.qty, 0), [lines])

  return (
    <>
      <h1 className="page-title">Basket</h1>
      <p className="lede">
        Build a shopping list and see what it costs at every store. Items you don't find at a store are estimated at the
        typical price, so stores that list less don't look cheaper by default.
      </p>

      <LocationPicker places={stocked} value={place} onPick={(p) => choose(p?.area_id ?? null, p?.hood ?? null)} />

      <Section title="Add products">
        <div className="controls">
          <label className="grow">
            Search by name
            <input type="search" dir="auto" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Product name" />
          </label>
        </div>
        {found.length > 0 && (
          <ul className="plain">
            {found.map((f) => (
              <li key={f.barcode}>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    add({ kind: 'product', label: f.name, qty: 1, barcodes: [Number(f.barcode)] })
                    setQuery('')
                    setFound([])
                  }}
                >
                  + <span dir="auto">{f.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {produce.length > 0 && (
          <>
            <h3>Fruit and vegetables</h3>
            <div className="chips">
              {produce.slice(0, 40).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className="chip"
                  onClick={() => add({ kind: 'produce', label: p.item, qty: 1, barcodes: [], key: p.key })}
                >
                  + {p.item}
                </button>
              ))}
            </div>
          </>
        )}
      </Section>

      <Section title={`Your list (${lines.length} items, ${count(totalItems)} units)`}>
        {lines.length === 0 ? (
          <p className="muted">Nothing yet. Add products above, or <Link to="/search">search prices</Link> first.</p>
        ) : (
          <Table label="Basket items">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Qty</th>
                <th scope="col"><span className="visually-hidden">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={`${l.label}-${i}`}>
                  <th scope="row" dir="auto">{l.label} <span className="muted small">{l.kind === 'produce' ? '/kg or unit' : ''}</span></th>
                  <td>
                    <label className="visually-hidden" htmlFor={`qty-${i}`}>Quantity for {l.label}</label>
                    <input
                      id={`qty-${i}`}
                      type="number"
                      min={0.25}
                      max={50}
                      step={0.25}
                      value={l.qty}
                      onChange={(e) => setQty(i, Math.min(50, Math.max(0.25, Number(e.target.value) || 1)))}
                      className="qty"
                    />
                  </td>
                  <td>
                    <button type="button" className="link-button" onClick={() => remove(i)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="controls">
          <button type="button" className="primary" disabled={lines.length === 0 || busy} onClick={() => compare()}>
            {busy ? 'Comparing…' : 'Compare at every store'}
          </button>
        </div>
      </Section>

      {error && <Notice tone="error">Couldn't compare the basket: {error}</Notice>}
      {busy && <Loading what="prices for every store" />}
      {result && (
        <Results
          result={result}
          onPickArea={(id) => compare(id, null)}
          onPickHood={(h) => compare(area, h)}
          onPickHoodOf={(a, h) => compare(a, h)}
          onPickHoodOnMap={(h) => {
            const found = findHood(places, h)
            if (found?.area_id) compare(found.area_id, h)
          }}
        />
      )}
    </>
  )
}

function Results({
  result,
  onPickArea,
  onPickHood,
  onPickHoodOf,
  onPickHoodOnMap,
}: {
  result: Result
  onPickArea: (area: string | null) => void
  onPickHood: (hood: number | null) => void
  onPickHoodOf: (area: string, hood: number) => void
  onPickHoodOnMap: (hood: number) => void
}) {
  const chosen = result.area ? result.areas.find((a) => String(a.area_id) === result.area) : undefined
  const chosenName = chosen ? String(chosen.city_en || chosen.city || result.area) : ''
  const best = result.stores[0] as Json | undefined
  const hoodRow = result.hood !== null ? result.hoods.find((h) => Number(h.hood) === result.hood) : undefined
  const hoodName = hoodRow ? String(hoodRow.hood_name || '') : ''
  const listed = result.hood !== null ? result.hood_stores : result.area_stores
  const listTitle =
    result.hood !== null ? `Stores in ${hoodName || 'this neighbourhood'}, ${chosenName}` : `Stores in ${chosenName}`
  const hoodView = result.area !== null && result.hoods.length > 0
  return (
    <>
      <Stats>
        <Stat label="Typical total" value={money(result.typical_total)} hint="Median price for each item" />
        {best && <Stat label="Cheapest store" value={money(Number(best.est_total))} tone="good" hint={`${String(best.banner)}, ${String(best.store_name)}`} />}
        <Stat label="Items priced" value={count(result.items.length)} />
      </Stats>
      {result.missing_barcodes.length > 0 && (
        <Notice>No current price for {result.missing_barcodes.length} barcode(s): they are left out of the totals.</Notice>
      )}
      <Section title="On the map" note={hoodView ? 'Neighbourhoods of the chosen town. Click one to list its stores.' : 'Each dot is a store: green cheapest, red dearest by estimated total.'}>
        <div className="controls">
          <label>
            Town
            <select value={result.area ?? ''} onChange={(e) => onPickArea(e.target.value || null)}>
              <option value="">All of Israel</option>
              {result.areas.map((a) => (
                <option key={String(a.area_id)} value={String(a.area_id)} dir="auto">
                  {String(a.city_en || a.city || a.area_id)} · {money(Number(a.est_total))}
                </option>
              ))}
            </select>
          </label>
          {hoodView && (
            <label>
              Neighbourhood
              <select value={result.hood ?? ''} onChange={(e) => onPickHood(e.target.value === '' ? null : Number(e.target.value))}>
                <option value="">Whole town</option>
                {result.hoods.map((h) => (
                  <option key={String(h.hood)} value={String(h.hood)} dir="auto">
                    {String(h.hood_name || h.hood)} · {money(Number(h.est_total))}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {hoodView ? (
          <BasketMap
            points={result.hood !== null ? result.hood_stores : result.area_stores}
            areas={result.hoods.map((h) => ({ ...h, area_id: `h:${String(h.hood)}` }))}
            selected={result.hood !== null ? `h:${result.hood}` : null}
            outlineUrl="/api/geo/hoods"
            focusAreas={result.hoods.map((h) => `h:${String(h.hood)}`)}
            quiet
            onPick={(id) => onPickHood(id === null ? null : Number(id.slice(2)))}
          />
        ) : (
          <BasketMap
            points={result.area ? result.area_stores : result.stores}
            areas={result.areas}
            selected={result.area}
            onPick={onPickArea}
            onPickHoodOnMap={onPickHoodOnMap}
          />
        )}
      </Section>
      {!result.area && result.all_hoods.length > 0 && (
        <Section title="Neighbourhoods in Israel" note="Each neighbourhood with compared stores is shaded by its cheapest basket. Click one to see its stores.">
          <BasketMap
            points={[]}
            areas={result.all_hoods.map((h) => ({ ...h, area_id: `h:${String(h.hood)}` }))}
            selected={null}
            outlineUrl="/api/geo/hoods"
            quiet
            onPick={(id) => {
              const row = id === null ? undefined : result.all_hoods.find((h) => `h:${String(h.hood)}` === id)
              if (row) onPickHoodOf(String(row.area_id), Number(row.hood))
            }}
          />
        </Section>
      )}
      {result.area && (
        <Section title={listTitle} note="The same estimated totals, for this place only, cheapest first.">
          {listed.length === 0 ? (
            <p className="muted">No compared store here carries the basket.</p>
          ) : (
            <Table label={listTitle}>
              <thead>
                <tr>
                  <th scope="col">Store</th>
                  <th scope="col">Banner</th>
                  <th scope="col" className="num">Estimated total</th>
                  <th scope="col" className="num">Items listed</th>
                </tr>
              </thead>
              <tbody>
                {listed.map((s, i) => (
                  <tr key={`${String(s.store_id)}-area-${i}`}>
                    <th scope="row" dir="auto">{String(s.store_name)}</th>
                    <td dir="auto">{String(s.banner)}</td>
                    <td className="num">{money(Number(s.est_total))}</td>
                    <td className="num">{count(Number(s.carried))} of {count(result.items.length)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Section>
      )}
      <Section title="Cheapest stores" note="Estimated totals: the store's own prices for what it lists, the typical price for the rest.">
        <Table label="Cheapest stores">
          <thead>
            <tr>
              <th scope="col">Store</th>
              <th scope="col">Banner</th>
              <th scope="col" className="num">Estimated total</th>
              <th scope="col" className="num">Items listed</th>
            </tr>
          </thead>
          <tbody>
            {result.stores.map((s, i) => (
              <tr key={`${String(s.store_id)}-${i}`}>
                <th scope="row" dir="auto">{String(s.store_name)}{String(s.city_en) && <span className="muted">, {String(s.city_en)}</span>}</th>
                <td dir="auto">{String(s.banner)}</td>
                <td className="num">{money(Number(s.est_total))}</td>
                <td className="num">{count(Number(s.carried))} of {count(result.items.length)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>
      <Section title="By banner">
        <Table label="By banner">
          <thead>
            <tr>
              <th scope="col">Banner</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col" className="num">Cheapest</th>
              <th scope="col" className="num">Dearest</th>
            </tr>
          </thead>
          <tbody>
            {result.banners.map((b, i) => (
              <tr key={`${String(b.banner)}-${i}`}>
                <th scope="row" dir="auto">{String(b.banner)}</th>
                <td className="num">{count(Number(b.stores))}</td>
                <td className="num">{money(Number(b.min))}</td>
                <td className="num">{money(Number(b.max))}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>
      {result.pairs.length > 0 && (
        <Section title="Split between two stores" note="Each item bought where the pair sells it cheaper.">
          <ul className="plain">
            {result.pairs.map((p, i) => (
              <li key={i} dir="auto">{Object.entries(p).filter(([k]) => /store|total|save/.test(k)).map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}

// Towns (or, once a town is chosen, its neighbourhoods) shaded by the cheapest basket there.
// Clicking one picks it; clicking the picked one again goes back up a level.
function BasketMap({
  points,
  areas,
  selected,
  outlineUrl,
  focusAreas,
  quiet,
  onPick,
  onPickHoodOnMap,
}: {
  onPickHoodOnMap?: (hood: number) => void
  points: Json[]
  areas: Json[]
  selected: string | null
  outlineUrl?: string
  focusAreas?: string[]
  quiet?: boolean
  onPick: (id: string | null) => void
}) {
  const priced = points.flatMap((s) => {
    const p = pointOf(s)
    return p ? [{ p, total: Number(s.est_total), s }] : []
  })
  const totals = areas.map((a) => Number(a.est_total))
  if (priced.length === 0 && areas.length === 0) return <p className="muted">No store locations for this list.</p>
  const lo = totals.length ? Math.min(...totals) : 0
  const hi = totals.length ? Math.max(...totals) : 0
  const span = hi - lo || 1
  const fills: Record<string, string> = {}
  const notes: Record<string, string> = {}
  for (const a of areas) {
    const id = String(a.area_id)
    fills[id] = priceColor((Number(a.est_total) - lo) / span)
    const name = a.hood_name ? `${String(a.hood_name)} · ` : ''
    notes[id] = `${name}${money(Number(a.est_total))} at ${String(a.banner)} · ${count(Number(a.stores))} stores`
  }
  const dotPrices = priced.map((x) => x.total)
  const dlo = dotPrices.length ? Math.min(...dotPrices) : 0
  const dspan = (dotPrices.length ? Math.max(...dotPrices) : 0) - dlo || 1
  return (
    <MapView
      label="Cheapest basket by place"
      outlines
      outlineUrl={outlineUrl}
      focusAreas={focusAreas}
      quiet={quiet}
      fills={fills}
      areaNote={notes}
      selectedArea={selected}
      onHoodClick={onPickHoodOnMap}
      onAreaClick={(id) => onPick(id === selected ? null : id)}
      dots={priced.map((x) => ({
        lat: x.p.lat,
        lon: x.p.lon,
        radius: 2.8,
        color: priceColor((x.total - dlo) / dspan),
        title: `${String(x.s.banner)} · ${String(x.s.store_name)}: ${money(x.total)}`,
      }))}
      legend={
        <span className="small">
          {money(lo)} <span className="legend-bar" style={{ background: 'linear-gradient(90deg, #4ccb7a, #6b6b6b, #e5484d)' }} /> {money(hi)}. Click a place to see its stores.
        </span>
      }
    />
  )
}
