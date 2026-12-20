import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, money, pct } from '../api'
import MapView from '../components/MapView'
import { priceColor } from '../geo'

type Data = Awaited<ReturnType<typeof api.meat>>

export default function Meat() {
  const [aisle, setAisle] = useState('beef')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    setError(null)
    api
      .meat(aisle)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [aisle])

  const best = data?.banners[0]
  const worst = data?.banners[data.banners.length - 1]

  return (
    <>
      <h1 className="page-title">Meat &amp; cheese</h1>
      <p className="lede">
        Beef and cheese priced per kilo at every banner. Each banner is scored on the same products by the average of its
        percent gaps. 100 is the national typical price per kilo; 95 means 5% cheaper on average.
      </p>
      <fieldset className="segmented">
        <legend className="visually-hidden">Aisle</legend>
        {(data?.aisles ?? [{ key: 'beef', label: 'Beef' }, { key: 'cheese', label: 'Cheese' }]).map((a) => (
          <label key={a.key}>
            <input type="radio" name="aisle" checked={aisle === a.key} onChange={() => setAisle(a.key)} /> {a.label}
          </label>
        ))}
      </fieldset>
      {error && <Notice tone="error">Couldn't load prices: {error}</Notice>}
      {!data && !error && <Loading what="prices per kilo at every store (this can take a minute)" />}
      {data && data.banners.length === 0 && (
        <Notice>No banner carries at least {data.min_products ?? 'enough'} of these products right now. Try again later.</Notice>
      )}
      {data && best && worst && (
        <>
          <Stats>
            <Stat label="Products compared" value={count(data.products_count)} />
            <Stat label="Banners ranked" value={count(data.banners.length)} />
            <Stat label="Cheapest" value={Number(best.index).toFixed(1)} tone="good" hint={String(best.banner)} />
            <Stat
              label="Priciest vs cheapest"
              value={`+${((Number(worst.index) / Number(best.index) - 1) * 100).toFixed(0)}%`}
              tone="bad"
              hint={String(worst.banner)}
            />
          </Stats>

          <Section title="Index by banner" note="Average percent gap. Each banner is compared only on the products it sells, so check the product count.">
            <Table label="Index by banner">
              <thead>
                <tr>
                  <th scope="col">Banner</th>
                  <th scope="col" className="num">Index</th>
                  <th scope="col" className="num">Vs typical</th>
                  <th scope="col" className="num">Products</th>
                  <th scope="col" className="num">Stores</th>
                </tr>
              </thead>
              <tbody>
                {data.banners.map((b) => (
                  <tr key={String(b.banner)}>
                    <th scope="row" dir="auto">
                      <Link to={`/chains/${encodeURIComponent(String(b.brand))}`}>{String(b.banner)}</Link>
                    </th>
                    <td className="num">{Number(b.index).toFixed(1)}</td>
                    <td className={`num ${Number(b.vs_typical) < 0 ? 'good-text' : 'bad-text'}`}>{pct(Number(b.vs_typical))}</td>
                    <td className="num">{count(Number(b.products))}</td>
                    <td className="num">{count(Number(b.stores))}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>

          {data.towns.length > 0 && (
            <Section title="Price by town" note="Each town's average gap to the national typical price per kilo.">
              <MapView
                label="Towns by price per kilo"
                dots={data.towns.map((t) => ({
                  lat: Number(t.lat),
                  lon: Number(t.lon),
                  radius: 4,
                  color: priceColor(0.5 + Number(t.vs) / 40),
                  title: `${String(t.city_en)}: ${pct(Number(t.vs))} vs typical`,
                }))}
                legend={<span className="small">Green cheaper than typical, grey typical, red dearer.</span>}
              />
              <Table label="Price by town">
                <thead>
                  <tr>
                    <th scope="col">Town</th>
                    <th scope="col" className="num">Stores</th>
                    <th scope="col" className="num">Vs typical</th>
                  </tr>
                </thead>
                <tbody>
                  {data.towns.slice(0, 60).map((t) => (
                    <tr key={String(t.city_en)}>
                      <th scope="row" dir="auto">{String(t.city_en)}</th>
                      <td className="num">{count(Number(t.stores))}</td>
                      <td className={`num ${Number(t.vs) < 0 ? 'good-text' : 'bad-text'}`}>{pct(Number(t.vs))}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Section>
          )}

          <Section title="Products" note="Each product's typical price per kilo across the chains, and where it is cheapest.">
            <Table label="Products">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="num">Typical ₪/kg</th>
                  <th scope="col" className="num">Lowest ₪/kg</th>
                  <th scope="col">Cheapest</th>
                  <th scope="col" className="num">Stores</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p, i) => (
                  <tr key={i}>
                    <th scope="row" dir="auto">{String(p.product)}</th>
                    <td className="num">{money(Number(p.typical_kg))}</td>
                    <td className="num">{money(Number(p.cheapest_kg))}</td>
                    <td dir="auto">{String(p.cheapest_banner)}, {String(p.cheapest_store)}</td>
                    <td className="num">{count(Number(p.stores))}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>
        </>
      )}
    </>
  )
}
