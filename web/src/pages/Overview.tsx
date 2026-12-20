import { useEffect, useState } from 'react'
import SearchBox from '../components/SearchBox'
import { api, type Chain } from '../api'

const examples = [
  { label: 'Cottage cheese', q: 'קוטג' },
  { label: 'Bamba', q: 'במבה' },
  { label: 'Hummus', q: 'חומוס' },
  { label: 'Nutella', q: 'נוטלה' },
]

export default function Overview() {
  const [chains, setChains] = useState<Chain[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .chains()
      .then((d) => setChains(d.chains))
      .catch((e: Error) => setError(e.message))
  }, [])

  const totalStores = chains?.reduce((sum, c) => sum + c.stores, 0) ?? null

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Israel's grocery prices, in the open</p>
        <h1>What things cost, and where it's cheapest.</h1>
        <p className="lede">
          Every Israeli food chain publishes its prices every day. This turns those files into
          answers: one product, every chain, every store.
        </p>
        <SearchBox autoFocus />
        <ul className="examples" aria-label="Examples">
          {examples.map((ex) => (
            <li key={ex.q}>
              <a href={`/search?q=${encodeURIComponent(ex.q)}`}>{ex.label}</a>
            </li>
          ))}
        </ul>
      </section>

      <section className="stats" aria-label="Coverage">
        <Stat label="Chains" value={chains ? chains.length.toString() : error ? '—' : '…'} />
        <Stat label="Stores publishing" value={totalStores !== null ? totalStores.toLocaleString('en') : '…'} />
      </section>
      {error && (
        <p role="alert" className="notice">
          Couldn't load coverage right now ({error}). Search still works.
        </p>
      )}
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}
