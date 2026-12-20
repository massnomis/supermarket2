import { useEffect, useMemo, useState } from 'react'
import { Line, Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, money, pct, type WholesaleItem } from '../api'

type Data = Awaited<ReturnType<typeof api.wholesale>>
type History = { points: Record<string, unknown>[] }

export default function Wholesale() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<WholesaleItem | null>(null)
  const [history, setHistory] = useState<History | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    api.wholesale().then(setData).catch((e: ApiError) => setError(e.message))
  }, [])

  useEffect(() => {
    if (!picked) return
    let live = true
    setHistory(null)
    api
      .wholesaleHistory(Number(picked.product_id))
      .then((h) => live && setHistory(h))
      .catch(() => live && setHistory({ points: [] }))
    return () => {
      live = false
    }
  }, [picked])

  const filtered = useMemo(() => {
    if (!data || !data.ready) return []
    const q = query.trim().toLowerCase()
    return data.latest.filter((i) => !q || `${i.name} ${i.item} ${i.variety}`.toLowerCase().includes(q))
  }, [data, query])

  if (error) return <Notice tone="error">Couldn't load wholesale prices: {error}</Notice>
  if (!data) return <Loading what="wholesale prices" />
  if (!data.ready) return <Notice>{data.message}</Notice>

  return (
    <>
      <h1 className="page-title">Wholesale</h1>
      <p className="lede">
        What greengrocers and supermarkets pay for fruit and vegetables at Tzrifin, Israel's main wholesale market, surveyed
        every market morning, and how far the supermarket shelf sits above it.
      </p>
      <Stats>
        <Stat label="Latest survey" value={data.survey_date ?? '—'} hint="Tzrifin, Sunday to Thursday" />
        <Stat label="Items priced" value={count(data.items)} hint="Fruit, vegetables and citrus, by variety and size" />
        <Stat label="Up · down since last survey" value={`${data.up} ▲ · ${data.down} ▼`} hint="Moved more than 0.5%" />
      </Stats>

      <Section title="Index" note="Average of all items against their long-run average. 100 is the average.">
        {data.index.length > 0 ? (
          <Line
            label="Wholesale index"
            points={data.index.map((p) => ({ x: String(p.date).slice(0, 10), y: Number(p.index) }))}
            format={(v) => v.toFixed(1)}
          />
        ) : (
          <p className="muted">No index yet.</p>
        )}
      </Section>

      <Section title="Biggest movers since the last survey">
        <div className="two-col">
          <MoverList title="Climbs" rows={data.movers_up} />
          <MoverList title="Drops" rows={data.movers_down} />
        </div>
      </Section>

      <Section title="Shelf markup" note="Median supermarket price over the wholesale price, for items sold both ways.">
        {data.markup.length === 0 ? (
          <p className="muted">No shelf prices matched yet.</p>
        ) : (
          <Table label="Shelf markup">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" className="num">Wholesale</th>
                <th scope="col" className="num">Shelf</th>
                <th scope="col" className="num">Markup</th>
                <th scope="col" className="num">Stores</th>
              </tr>
            </thead>
            <tbody>
              {data.markup.map((m, i) => (
                <tr key={`${String(m.key)}-${i}`}>
                  <th scope="row" dir="auto">{String(m.item)}</th>
                  <td className="num">{money(Number(m.wholesale))}</td>
                  <td className="num">{money(Number(m.shelf))}</td>
                  <td className="num">{pct(Number(m.markup))}</td>
                  <td className="num">{count(Number(m.stores))}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Section>

      <Section title="All items" note="Choose an item to see its price history.">
        <div className="controls">
          <label className="grow">
            Filter
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or variety" />
          </label>
        </div>
        <Table label="Items">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Variety</th>
              <th scope="col">Grade</th>
              <th scope="col" className="num">Price</th>
              <th scope="col" className="num">Change</th>
              <th scope="col" className="num">Vs last year</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={`${i.product_id}-${i.grade}`} onClick={() => setPicked(i)} className="clickable">
                <th scope="row" dir="auto">{i.item}</th>
                <td dir="auto">{i.variety}</td>
                <td>{i.grade}</td>
                <td className="num">{money(i.price)} <span className="muted small">/{i.basis}</span></td>
                <td className={`num ${i.change > 0 ? 'bad-text' : i.change < 0 ? 'good-text' : ''}`}>{pct(i.change)}</td>
                <td className="num">{pct(i.vs_year)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      {picked && (
        <Section title={`${picked.item} · ${picked.variety}`} note="Monthly wholesale price, Tzrifin.">
          {!history && <Loading what="this item's history" />}
          {history && history.points.length === 0 && <p className="muted">No history for this item.</p>}
          {history && history.points.length > 0 && (
            <Line
              label={`Wholesale price history for ${picked.item}`}
              points={history.points.map((p) => ({ x: String(p.date).slice(0, 7), y: Number(p.price_a ?? p.price_m ?? 0) }))}
              format={(v) => money(v)}
            />
          )}
        </Section>
      )}
    </>
  )
}

function MoverList({ title, rows }: { title: string; rows: WholesaleItem[] }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul className="plain">
        {rows.map((r) => (
          <li key={`${r.product_id}-${r.grade}`}>
            <span dir="auto">{r.item}</span> {r.variety && <span className="muted" dir="auto">· {r.variety}</span>}{' '}
            <span className={r.change > 0 ? 'bad-text' : 'good-text'}>{pct(r.change)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
