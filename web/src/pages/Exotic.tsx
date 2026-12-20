import { useEffect, useState } from 'react'
import { Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, money, pct, type Json } from '../api'
import { ItemMap } from './Season'

type Data = Awaited<ReturnType<typeof api.exotic>>
type Detail = Awaited<ReturnType<typeof api.exoticItem>>

export default function Exotic() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)

  useEffect(() => {
    api.exotic().then(setData).catch((e: ApiError) => setError(e.message))
  }, [])

  useEffect(() => {
    if (!key) return
    let live = true
    setDetail(null)
    api
      .exoticItem(key)
      .then((d) => live && setDetail(d))
      .catch(() => live && setDetail(null))
    return () => {
      live = false
    }
  }, [key])

  if (error) return <Notice tone="error">Couldn't load exotic fruit prices: {error}</Notice>
  if (!data) return <Loading what="exotic fruit prices" />
  if (!data.ready) return <Notice>{data.message}</Notice>

  const top = data.markups[0]
  return (
    <>
      <h1 className="page-title">Exotic fruit</h1>
      <p className="lede">
        Dragon fruit, mango, passion fruit, lychee and the rest: every chain's and store's price, the wholesale market price
        and the markup, who carries what, and where each is cheapest right now.
      </p>
      <Stats>
        <Stat label="Fruits priced" value={`${data.fruits_priced} of ${data.fruits_total}`} hint={data.not_priced.length ? `Not in today's files: ${data.not_priced.map((n) => String(n.item)).join(', ')}` : undefined} />
        <Stat label="Stores selling any" value={count(data.stores_selling)} />
        {top && <Stat label="Biggest markup" value={pct(Number(top.markup))} hint={`${String(top.key)}: market to shelf`} tone="bad" />}
      </Stats>

      <Section title="Prices" note="Select a fruit for its prices by chain and by store.">
        <Table label="Exotic fruit prices">
          <thead>
            <tr>
              <th scope="col">Fruit</th>
              <th scope="col" className="num">Typical</th>
              <th scope="col" className="num">Cheapest brand</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col">Cheapest store</th>
            </tr>
          </thead>
          <tbody>
            {data.lineup.map((f) => (
              <tr key={String(f.key)}>
                <th scope="row">
                  <button type="button" className="link-button" onClick={() => setKey(String(f.key))}>
                    {String(f.emoji ?? '')} {String(f.item)}
                  </button>
                </th>
                <td className="num">{f.priced === true ? `${money(Number(f.typical))} /${String(f.basis)}` : '—'}</td>
                <td className="num">
                  {f.priced === true ? money(Number(f.cheapest_brand_price)) : '—'}{' '}
                  <span className="muted small" dir="auto">{String(f.cheapest_brand ?? '')}</span>
                </td>
                <td className="num">{count(Number(f.stores))}</td>
                <td dir="auto">{f.priced === true ? `${String(f.cheapest_store_banner ?? '')} · ${String(f.cheapest_store ?? '')}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      {key && (
        <Section title={detail ? `${key}: by chain` : 'Loading…'}>
          {!detail && <Loading what="this fruit" />}
          {detail && (
            <>
              <ItemMap rows={detail.map as Json[]} />
              <Table label="By chain">
                <thead>
                  <tr>
                    <th scope="col">Chain</th>
                    <th scope="col" className="num">Stores</th>
                    <th scope="col" className="num">Lowest</th>
                    <th scope="col" className="num">Median</th>
                    <th scope="col" className="num">Highest</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.chains.map((c, i) => (
                    <tr key={`${String(c.brand)}-${i}`}>
                      <th scope="row" dir="auto">{String(c.brand)}</th>
                      <td className="num">{count(Number(c.stores))}</td>
                      <td className="num">{money(Number(c.min))}</td>
                      <td className="num">{money(Number(c.median))}</td>
                      <td className="num">{money(Number(c.max))}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
        </Section>
      )}

      <Section title="Market to shelf" note="Tzrifin wholesale price against the typical shelf price.">
        <Table label="Market to shelf">
          <thead>
            <tr>
              <th scope="col">Fruit</th>
              <th scope="col" className="num">Wholesale</th>
              <th scope="col" className="num">Shelf</th>
              <th scope="col" className="num">Markup</th>
            </tr>
          </thead>
          <tbody>
            {data.markups.map((m, i) => (
              <tr key={`${String(m.key)}-${i}`}>
                <th scope="row" dir="auto">{String(m.key)}</th>
                <td className="num">{money(Number(m.wholesale))} <span className="muted small">/{String(m.basis)}</span></td>
                <td className="num">{money(Number(m.shelf))}</td>
                <td className="num">{pct(Number(m.markup))}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      <Section title="Who carries what" note="Share of exotic fruits each chain sells fresh.">
        <Table label="Chains carrying exotic fruit">
          <thead>
            <tr>
              <th scope="col">Chain</th>
              <th scope="col" className="num">Fruits</th>
              <th scope="col" className="num">Average share</th>
            </tr>
          </thead>
          <tbody>
            {data.chains.map((c: Json, i: number) => (
              <tr key={i}>
                <th scope="row" dir="auto">{String(c.brand)}</th>
                <td className="num">{String(c.fruits)} of {String(c.of)}</td>
                <td className="num">{pct(Number(c.avg_share) * 100)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>
    </>
  )
}
