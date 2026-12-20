import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import SearchBox from '../components/SearchBox'
import { Loading, Notice, Stat, Stats } from '../components/ui'
import { api, count, type Overview as OverviewData } from '../api'
import StoreMap from '../components/StoreMap'

const examples = [
  { label: 'Cottage cheese', q: 'קוטג' },
  { label: 'Bamba', q: 'במבה' },
  { label: 'Hummus', q: 'חומוס' },
  { label: 'Nutella', q: 'נוטלה' },
]

export default function Overview() {
  const [data, setData] = useState<OverviewData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.overview().then(setData).catch((e: Error) => setError(e.message))
  }, [])

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Israel's grocery prices, in the open</p>
        <h1>What things cost, and where it's cheapest.</h1>
        <p className="lede">
          Every Israeli food chain publishes its prices every day. This turns those files into answers: one product,
          every chain, every store.
        </p>
        <SearchBox autoFocus />
        <ul className="examples" aria-label="Examples">
          {examples.map((ex) => (
            <li key={ex.q}>
              <Link to={`/search?q=${encodeURIComponent(ex.q)}`}>{ex.label}</Link>
            </li>
          ))}
        </ul>
      </section>

      {error && <Notice tone="error">Couldn't load coverage right now ({error}). Search still works.</Notice>}
      {!data && !error && <Loading what="coverage" />}
      {data && (
        <Stats>
          <Stat label="Chains" value={count(data.chains)} hint={`${data.live_chains} publishing in the last ${data.live_days} days`} />
          <Stat label="Stores publishing" value={count(data.stores)} />
          <Stat label="Towns" value={count(data.towns)} />
          <Stat
            label="Data pipeline"
            value={data.pipeline_status}
            tone={data.pipeline_status === 'healthy' ? 'good' : 'bad'}
            hint={`${data.stale_feeds} feeds with no recent file`}
          />
        </Stats>
      )}
      <section className="section">
        <h2>Where the stores are</h2>
        <p className="muted small">Every store that publishes its prices, one dot each.</p>
        <StoreMap label="All stores that publish prices" height={480} />
      </section>
      <p className="muted small">
        Browse by <Link to="/chains">chain</Link>, the <Link to="/index">staples index</Link>, or today's{' '}
        <Link to="/deals">deals</Link>.
      </p>
    </>
  )
}
