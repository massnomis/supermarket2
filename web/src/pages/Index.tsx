import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Loading, Notice, Section, Table } from '../components/ui'
import { api, ApiError, pct, count, type IndexRow } from '../api'

const SIZES = [
  { label: 'All banners', min: 1 },
  { label: '5+ stores', min: 5 },
  { label: '20+ stores', min: 20 },
]

export default function Index() {
  const [min, setMin] = useState(5)
  const [rows, setRows] = useState<IndexRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setRows(null)
    setError(null)
    api
      .index(min)
      .then((d) => live && setRows(d.rows))
      .catch((e: ApiError) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [min])

  return (
    <>
      <h1 className="page-title">Staples index</h1>
      <p className="lede">
        100 is the national typical price for the 16 staples. Below 100 is cheaper. Each banner is compared on the staples
        it carries.
      </p>
      <fieldset className="segmented">
        <legend className="visually-hidden">Banner size</legend>
        {SIZES.map((s) => (
          <label key={s.min}>
            <input type="radio" name="size" checked={min === s.min} onChange={() => setMin(s.min)} /> {s.label}
          </label>
        ))}
      </fieldset>
      {error && <Notice tone="error">Couldn't build the index: {error}</Notice>}
      {!rows && !error && <Loading what="the staples index (first load fetches 16 products)" />}
      {rows && (
        <Section title={`${count(rows.length)} banners`} note="Bars show how far each banner sits from 100.">
          <Table label="Staples index">
            <thead>
              <tr>
                <th scope="col">Banner</th>
                <th scope="col" className="num">Index</th>
                <th scope="col" className="num">Vs typical</th>
                <th scope="col" className="num">Staples</th>
                <th scope="col" className="num">Stores</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.banner}>
                  <th scope="row" dir="auto">
                    <Link to={`/chains/${encodeURIComponent(r.brand)}`}>{r.banner}</Link>
                  </th>
                  <td className="num">{r.index.toFixed(1)}</td>
                  <td className={`num ${r.vs_typical < 0 ? 'good-text' : 'bad-text'}`}>{pct(r.vs_typical)}</td>
                  <td className="num">{r.items}</td>
                  <td className="num">{r.stores}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Section>
      )}
    </>
  )
}
