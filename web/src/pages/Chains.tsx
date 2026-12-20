import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Loading, Notice, Section, Table } from '../components/ui'
import { api, ApiError, count, when, type Brand } from '../api'

export default function Chains() {
  const [brands, setBrands] = useState<Brand[] | null>(null)
  const [days, setDays] = useState(7)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .brands()
      .then((d) => {
        setBrands(d.brands)
        setDays(d.live_days)
      })
      .catch((e: ApiError) => setError(e.message))
  }, [])

  return (
    <>
      <h1 className="page-title">Chains</h1>
      <p className="lede">
        The retail groups publishing prices: their store banners, where they operate, how they price the staples, and how
        fresh their files are.
      </p>
      {error && <Notice tone="error">Couldn't load chains: {error}</Notice>}
      {!brands && !error && <Loading what="chains" />}
      {brands && (
        <Section title={`${brands.length} chains`}>
          <Table label="Chains">
            <thead>
              <tr>
                <th scope="col">Chain</th>
                <th scope="col" className="num">Stores</th>
                <th scope="col" className="num">Banners</th>
                <th scope="col" className="num">Towns</th>
                <th scope="col">Newest file</th>
              </tr>
            </thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.brand} className={b.live ? '' : 'muted-row'}>
                  <th scope="row" dir="auto">
                    <Link to={`/chains/${encodeURIComponent(b.brand)}`}>{b.brand}</Link>
                    {!b.live && <span className="tag warn">no recent file</span>}
                  </th>
                  <td className="num">{count(b.stores)}</td>
                  <td className="num">{count(b.banners)}</td>
                  <td className="num">{count(b.cities)}</td>
                  <td className="small">{when(b.last_update)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="muted small">
            Chains with no new file for over {days} days are left out of headline numbers, comparisons and deals.
          </p>
        </Section>
      )}
    </>
  )
}
