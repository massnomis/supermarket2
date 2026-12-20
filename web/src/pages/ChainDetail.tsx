import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Bars, Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, pct, when } from '../api'
import StoreMap from '../components/StoreMap'

type Brand = Awaited<ReturnType<typeof api.brand>>

export default function ChainDetail() {
  const { brand: name = '' } = useParams()
  const [data, setData] = useState<Brand | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    setError(null)
    api
      .brand(name)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.status === 404 ? 'No chain with that name.' : e.message))
    return () => {
      live = false
    }
  }, [name])

  if (error) return <Notice tone="error">{error} <Link to="/chains">Back to chains</Link></Notice>
  if (!data) return <Loading what={name} />

  const towns = [...data.towns].sort((a, b) => b.stores - a.stores)
  return (
    <>
      <Link to="/chains" className="back">← All chains</Link>
      <h1 className="page-title" dir="auto">{data.brand}</h1>
      <Stats>
        <Stat label="Stores" value={count(data.stores)} />
        <Stat label="Banners" value={count(data.banners_count)} />
        <Stat label="Towns" value={count(data.towns_count)} />
        <Stat label="Products per store" value={count(Math.round(data.per_store))} />
      </Stats>
      <p className="muted small">
        Newest file {when(data.last_update)}
        {!data.live && ' · no recent file, so this chain is left out of headline numbers and comparisons'}
      </p>
      {data.warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}

      {data.staples_index.length > 0 && (
        <Section title="Staples index" note="100 is the national typical price for the staples. Below 100 is cheaper.">
          <Table label="Staples index for this chain">
            <thead>
              <tr>
                <th scope="col">Banner</th>
                <th scope="col" className="num">Index</th>
                <th scope="col" className="num">Vs typical</th>
                <th scope="col" className="num">Staples</th>
              </tr>
            </thead>
            <tbody>
              {data.staples_index.map((r) => (
                <tr key={r.banner}>
                  <th scope="row" dir="auto">{r.banner}</th>
                  <td className="num">{r.index.toFixed(1)}</td>
                  <td className="num">{pct(r.vs_typical)}</td>
                  <td className="num">{r.items}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Section>
      )}

      <Section title="Banners" note="Each banner is a separate price feed with its own stores and prices.">
        <Table label="Banners">
          <thead>
            <tr>
              <th scope="col">Banner</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col" className="num">Shelf prices</th>
              <th scope="col" className="num">Deal rows</th>
              <th scope="col">Freshness</th>
            </tr>
          </thead>
          <tbody>
            {data.banners.map((b, i) => (
              <tr key={`${b.banner}-${i}`}>
                <th scope="row" dir="auto">{String(b.banner)}</th>
                <td className="num">{count(Number(b.stores))}</td>
                <td className="num">{count(Number(b.listings))}</td>
                <td className="num">{count(Number(b.promo_rows))}</td>
                <td>{String(b.status ?? '—')}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      <Section title="On the map" note="Towns are shaded by how many of this chain's stores they have.">
        <StoreMap label={`${data.brand} stores`} filters={{ brand: data.brand }} areas />
      </Section>
      <Section title="Where it operates" note="Towns and councils with its stores.">
        <Bars
          rows={towns.slice(0, 15).map((t) => ({ label: t.area, value: t.stores }))}
          format={(v) => count(v)}
        />
      </Section>
    </>
  )
}
