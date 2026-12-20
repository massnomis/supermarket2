import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, pct } from '../api'
import MapView from '../components/MapView'
import { pointOf } from '../geo'

type Data = Awaited<ReturnType<typeof api.assortment>>

const tierClass = (t: unknown) => (t === 'Discount' ? 'good-text' : t === 'Premium' ? 'bad-text' : '')

export default function Assortment() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.assortment().then(setData).catch((e: ApiError) => setError(e.message))
  }, [])

  if (error) return <Notice tone="error">Couldn't load this page: {error}</Notice>
  if (!data) return <Loading what="who sells what (this can take a minute)" />
  if (!data.ready) return <Notice>{data.message}</Notice>

  return (
    <>
      <h1 className="page-title">Who sells what</h1>
      <p className="lede">
        Which banners sell which products, and what that says about each one: how its prices compare with the typical
        price, how wide its range is, and which aisles it is strong, thin, cheap or dear in.
      </p>
      <Stats>
        <Stat label="Items compared" value={data.items_compared === null ? '—' : count(data.items_compared)} hint="Catalogue products plus fruit and vegetables" />
        <Stat label="Banners profiled" value={count(data.banners_profiled)} hint={`Banners with at least ${data.min_profile_stores} pricing stores`} />
        <Stat label="Stores profiled" value={count(data.stores_profiled)} />
        <Stat
          label="Discount · mid · premium"
          value={`${data.tiers['Discount'] ?? 0} · ${data.tiers['Mid-priced'] ?? 0} · ${data.tiers['Premium'] ?? 0}`}
          hint={`Discount: ${Math.abs(data.tier_rules.discount_at)}% or more under typical. Premium: ${data.tier_rules.premium_at}% or more over.`}
        />
      </Stats>
      {!data.has_store_prices && (
        <Notice>Store-by-store catalogue prices arrive with the next catalogue build; until then store profiles use fruit and vegetable prices only.</Notice>
      )}

      <Section title="How the chains differ">
        <ul className="notes">
          {data.differences.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <Section title="Banner profiles" note="Level is the banner's average gap to the typical price. Breadth is how much of the catalogue it sells.">
        <Table label="Banner profiles">
          <thead>
            <tr>
              <th scope="col">Banner</th>
              <th scope="col">Tier</th>
              <th scope="col" className="num">Level</th>
              <th scope="col" className="num">Stores</th>
              <th scope="col">Range</th>
              <th scope="col">Strong in</th>
              <th scope="col">Thin in</th>
            </tr>
          </thead>
          <tbody>
            {data.banners.map((b) => (
              <tr key={String(b.banner)} className={b.ranked ? '' : 'muted-row'}>
                <th scope="row" dir="auto">{String(b.banner)}</th>
                <td className={tierClass(b.tier)}>{String(b.tier ?? '—')}</td>
                <td className="num">{pct(Number(b.level))}</td>
                <td className="num">{count(Number(b.stores))}</td>
                <td>{String(b.range ?? '—')}</td>
                <td dir="auto">{listText(b.strong)}</td>
                <td dir="auto">{listText(b.thin)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      <Section title="Aisle profile" note="Each cell is the banner's gap to the typical price in that aisle. Green cheaper, red dearer.">
        <Table label="Aisle profile">
          <thead>
            <tr>
              <th scope="col">Banner</th>
              {data.aisles.map((a) => (
                <th key={a} scope="col" className="num" dir="auto">{a}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.grid.map((row) => (
              <tr key={row.banner}>
                <th scope="row" dir="auto">
                  <Link to={`/chains`}>{row.banner}</Link>
                </th>
                {data.aisles.map((a) => {
                  const v = row.cells[a]
                  const n = v === undefined || v === null ? null : Number(v)
                  return (
                    <td key={a} className={`num ${n === null ? '' : n < 0 ? 'good-text' : 'bad-text'}`}>
                      {n === null ? '' : pct(n)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      <Section title="On the map" note="Each dot is a store, coloured by its tier: green discount, grey mid-priced, red premium.">
        <MapView
          label="Stores by price tier"
          dots={data.map.flatMap((s) => {
            const p = pointOf(s)
            if (!p) return []
            const color = s.tier === 'Discount' ? '#4ccb7a' : s.tier === 'Premium' ? '#e5484d' : '#8a8a8a'
            return [{ lat: p.lat, lon: p.lon, radius: 2.2, color, title: `${String(s.banner)} · ${String(s.store_name)}: ${String(s.tier ?? '')}` }]
          })}
        />
      </Section>
      <Section title="Stores" note="Each store against its own banner's average.">
        <Table label="Stores">
          <thead>
            <tr>
              <th scope="col">Store</th>
              <th scope="col">Banner</th>
              <th scope="col">Town</th>
              <th scope="col">Tier</th>
              <th scope="col" className="num">Level</th>
            </tr>
          </thead>
          <tbody>
            {data.stores.map((s) => (
              <tr key={String(s.store_id)}>
                <th scope="row" dir="auto">{String(s.store_name)}</th>
                <td dir="auto">{String(s.banner)}</td>
                <td dir="auto">{String(s.city_en || '—')}</td>
                <td className={tierClass(s.tier)}>{String(s.tier ?? '—')}</td>
                <td className="num">{pct(Number(s.level))}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>
    </>
  )
}

function listText(v: unknown): string {
  return Array.isArray(v) ? v.join(', ') : typeof v === 'string' ? v : '—'
}
