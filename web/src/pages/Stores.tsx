import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Bars, Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, when, type StoreRow } from '../api'
import StoreMap from '../components/StoreMap'

type Result = Awaited<ReturnType<typeof api.stores>>

export default function Stores() {
  const [town, setTown] = useState('')
  const [brand, setBrand] = useState('')
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 250)
    return () => clearTimeout(id)
  }, [text])

  useEffect(() => {
    let live = true
    setError(null)
    api
      .stores({ town, brand, q: query })
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [town, brand, query])

  const brands = useMemo(() => {
    if (!data) return []
    return [...new Set(data.by_banner.map((b) => b.banner))]
  }, [data])

  return (
    <>
      <h1 className="page-title">Store finder</h1>
      <p className="lede">
        Every store that publishes its prices. Filter by town or chain, or search by name or street. Feeds with no new
        file for a week are left out.
      </p>
      <div className="controls">
        <label>
          Town
          <select value={town} onChange={(e) => setTown(e.target.value)}>
            <option value="">All towns</option>
            {data?.town_options.map((t) => (
              <option key={t.city} value={t.city} dir="auto">
                {t.city_en && t.city_en !== t.city ? `${t.city_en} (${t.city})` : t.city} · {t.count}
              </option>
            ))}
          </select>
        </label>
        <label>
          Chain
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">All chains</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label className="grow">
          Name or street
          <input
            type="search"
            dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Store name or street"
          />
        </label>
      </div>
      {error && <Notice tone="error">Couldn't load stores: {error}</Notice>}
      {!data && !error && <Loading what="stores" />}
      {data && (
        <>
          <Stats>
            <Stat label="Stores" value={count(data.count)} />
            <Stat label="Towns" value={count(data.towns_count)} />
            <Stat label="Chains" value={count(data.chains_count)} />
            <Stat label="Banners" value={count(data.banners_count)} />
          </Stats>
          {data.count === 0 ? (
            <p className="muted">No stores match these filters.</p>
          ) : (
            <>
              <Section title="On the map" note="Towns are shaded by how many of these stores they have.">
                <StoreMap label="Stores on the map" filters={{ town, brand, q: query }} areas />
              </Section>
              <Section title="Stores by banner">
                <Bars rows={data.by_banner.map((b) => ({ label: b.banner, value: b.stores }))} format={(v) => count(v)} />
              </Section>
              <Section title="Directory" note="Open a store to search its shelf and see its prices against the country.">
                <StoreTable rows={data.stores} />
                {data.truncated && <p className="muted small">Showing the first 3,000. Narrow the filters to see the rest.</p>}
              </Section>
            </>
          )}
        </>
      )}
    </>
  )
}

function StoreTable({ rows }: { rows: StoreRow[] }) {
  return (
    <Table label="Stores">
      <thead>
        <tr>
          <th scope="col">Store</th>
          <th scope="col">Banner</th>
          <th scope="col">Town</th>
          <th scope="col">Address</th>
          <th scope="col">Last file</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.store_id}>
            <th scope="row" dir="auto">
              <Link to={`/stores/${encodeURIComponent(s.store_id)}`}>{s.store_name || s.banner}</Link>
              {s.store_number !== null && <span className="muted small"> #{s.store_number}</span>}
            </th>
            <td dir="auto">{s.banner}</td>
            <td dir="auto">{s.city_en || s.city || '—'}</td>
            <td dir="auto">{s.address || '—'}</td>
            <td className="small">{when(s.last_seen)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
