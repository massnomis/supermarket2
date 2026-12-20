import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Line, Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, money, count, type Json } from '../api'

type Tab = 'shelf' | 'staples' | 'tzrifin'

export default function History() {
  const [tab, setTab] = useState<Tab>('shelf')
  return (
    <>
      <h1 className="page-title">Price history</h1>
      <p className="lede">
        Shelf prices over time from the files every food chain publishes, as collected by over.org.il, plus longer-term
        wholesale and staple series.
      </p>
      <fieldset className="segmented">
        <legend className="visually-hidden">Source</legend>
        {(
          [
            ['shelf', 'Supermarket shelf'],
            ['tzrifin', 'Tzrifin wholesale'],
            ['staples', 'Staples'],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="source" checked={tab === value} onChange={() => setTab(value)} /> {label}
          </label>
        ))}
      </fieldset>
      {tab === 'shelf' && <ShelfTab />}
      {tab === 'staples' && <StaplesTab />}
      {tab === 'tzrifin' && (
        <Section title="Tzrifin wholesale">
          <p>
            Wholesale prices and their monthly history are on the <Link to="/wholesale">Wholesale</Link> page: pick any item
            there to see its line.
          </p>
        </Section>
      )}
    </>
  )
}

function ShelfTab() {
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<{ item_code: string; names: string[] }[]>([])
  const [code, setCode] = useState<string | null>(null)
  const [data, setData] = useState<Awaited<ReturnType<typeof api.shelfHistory>> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 350)
    return () => clearTimeout(id)
  }, [q])

  useEffect(() => {
    if (query.length < 2) return
    let live = true
    api
      .shelfSearch(query)
      .then((d) => live && setItems(d.items as { item_code: string; names: string[] }[]))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [query])

  useEffect(() => {
    if (!code) return
    let live = true
    setData(null)
    setError(null)
    api
      .shelfHistory(code)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [code])

  return (
    <>
      <Section title="Find a product" note="Type a Hebrew or English name, or a barcode.">
        <div className="controls">
          <label className="grow">
            Product
            <input type="search" dir="auto" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חלב תנובה 3%" />
          </label>
        </div>
        {items.length > 0 && (
          <ul className="plain">
            {items.slice(0, 12).map((it) => (
              <li key={it.item_code}>
                <button type="button" className="link-button" onClick={() => setCode(it.item_code)} dir="auto">
                  {it.names?.[0] ?? it.item_code}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {error && <Notice tone="error">{error}</Notice>}
      {code && !data && !error && <Loading what="every chain's price history (the first look can take a minute)" />}
      {data && <ShelfDetail data={data} />}
    </>
  )
}

function ShelfDetail({ data }: { data: Awaited<ReturnType<typeof api.shelfHistory>> }) {
  const chains = [...new Set(data.steps.map((s) => String(s.chain)))].slice(0, 6)
  return (
    <>
      {data.truncated && <Notice>over.org.il returned a partial history for this product.</Notice>}
      {data.record_start && <p className="muted small">Record starts {data.record_start}.</p>}
      <Section title="Current shelf price by chain">
        <Table label="Current prices by chain">
          <thead>
            <tr>
              <th scope="col">Chain</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col" className="num">Cheapest</th>
              <th scope="col" className="num">Typical</th>
              <th scope="col" className="num">Dearest</th>
            </tr>
          </thead>
          <tbody>
            {data.current.map((c, i) => (
              <tr key={`${String(c.chain_name)}-${i}`}>
                <th scope="row" dir="auto">{String(c.chain_name)}</th>
                <td className="num">{count(Number(c.stores))}</td>
                <td className="num">{money(Number(c.min))}</td>
                <td className="num">{money(Number(c.median))}</td>
                <td className="num">{money(Number(c.max))}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>
      {chains.length > 0 && (
        <Section title="Price over time" note="Each chain's cheapest store price, step by step.">
          {chains.map((chain) => {
            const pts = data.steps
              .filter((s) => String(s.chain) === chain && s.band === 'min_price')
              .map((s) => ({ x: String(s.date).slice(0, 10), y: Number(s.price) }))
              .filter((p) => Number.isFinite(p.y))
            return (
              <div key={chain} className="chart-block">
                <h3 dir="auto">{chain}</h3>
                <Line label={`${chain} price over time`} points={pts} format={(v) => money(v)} />
              </div>
            )
          })}
        </Section>
      )}
      {data.promotions.length > 0 && (
        <Section title="Promotions">
          <Table label="Promotions">
            <thead>
              <tr>
                <th scope="col">Chain</th>
                <th scope="col">Deal</th>
                <th scope="col" className="num">Price</th>
              </tr>
            </thead>
            <tbody>
              {data.promotions.slice(0, 50).map((p: Json, i: number) => (
                <tr key={i}>
                  <td dir="auto">{String(p.chain_name ?? p.chain ?? '')}</td>
                  <td dir="auto">{String(p.description ?? '')}</td>
                  <td className="num">{money(Number(p.discounted_price))}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Section>
      )}
    </>
  )
}

function StaplesTab() {
  const [items, setItems] = useState<{ barcode: string; label: string; emoji: string }[]>([])
  const [bc, setBc] = useState<string | null>(null)
  const [data, setData] = useState<Awaited<ReturnType<typeof api.stapleHistory>> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.staples().then((d) => {
      setItems(d.items)
      setBc(d.items[0]?.barcode ?? null)
    })
  }, [])

  useEffect(() => {
    if (!bc) return
    let live = true
    setData(null)
    setError(null)
    api
      .stapleHistory(bc)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [bc])

  return (
    <>
      <Section title="Staples" note="Older months use the stores' current prices and the day each last changed. Thin months are left out.">
        <div className="controls">
          <label>
            Staple
            <select value={bc ?? ''} onChange={(e) => setBc(e.target.value)}>
              {items.map((i) => (
                <option key={i.barcode} value={i.barcode}>
                  {i.emoji} {i.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Section>
      {error && <Notice tone="error">{error}</Notice>}
      {bc && !data && !error && <Loading what="this staple's history" />}
      {data && (
        <>
          <Stats>
            <Stat label="Stores now" value={count(data.stores_now)} />
            <Stat label="Months shown" value={count(data.points.length)} />
          </Stats>
          <Line
            label="Typical shelf price over time"
            points={data.points.map((p) => ({ x: String(p.date).slice(0, 7), y: Number(p.typical) }))}
            format={(v) => money(v)}
          />
        </>
      )}
    </>
  )
}
