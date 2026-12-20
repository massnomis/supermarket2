import { useEffect, useState } from 'react'
import { Loading, Notice, Section, Stat, Stats, Table } from '../components/ui'
import { api, ApiError, count, when } from '../api'

type Data = Awaited<ReturnType<typeof api.pipeline>>

export default function Pipeline() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.pipeline().then(setData).catch((e: ApiError) => setError(e.message))
  }, [])

  if (error) return <Notice tone="error">Couldn't load the pipeline status: {error}</Notice>
  if (!data) return <Loading what="pipeline status" />

  return (
    <>
      <h1 className="page-title">Data pipeline</h1>
      <p className="lede">
        The project downloads every chain's price, store and promotion files around the clock, then parses and publishes
        them. Here is how fresh each feed is.
      </p>
      <Stats>
        <Stat label="Pipeline" value={data.status} tone={data.status === 'healthy' ? 'good' : 'bad'} />
        <Stat label="Newest file" value={when(data.newest_file)} />
        <Stat label="Feeds updated within a day" value={count(data.counts['Fresh'] ?? 0)} />
        <Stat label="Feeds stale or empty" value={count((data.counts['Stale'] ?? 0) + (data.counts['No data'] ?? 0))} />
      </Stats>
      <Stats>
        <Stat label="Price rows held" value={count(data.totals.price_rows)} />
        <Stat label="Current shelf prices" value={count(data.totals.listings_now)} />
        <Stat label="Deal rows" value={count(data.totals.promo_rows)} />
        <Stat label="Stores covered" value={count(data.totals.stores)} />
      </Stats>
      {data.timeline_errors.map((e) => (
        <Notice key={e}>{e} The status above is still current.</Notice>
      ))}
      {data.stale.length > 0 && (
        <Section title={`Stale feeds: no new file for over ${data.live_days} days`} note="Left out of the headline counts, comparisons and deals.">
          <Table label="Stale feeds">
            <thead>
              <tr>
                <th scope="col">Feed</th>
                <th scope="col" className="num">Days since newest file</th>
                <th scope="col">Newest file</th>
                <th scope="col" className="num">Stores</th>
              </tr>
            </thead>
            <tbody>
              {data.stale.map((f, i) => (
                <tr key={`${String(f.banner)}-${i}`}>
                  <th scope="row" dir="auto">{String(f.banner)}</th>
                  <td className="num">{f.hours === null ? '—' : Math.round(Number(f.hours) / 24)}</td>
                  <td className="small">{when(f.last_update as string | null)}</td>
                  <td className="num">{count(Number(f.stores))}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Section>
      )}
      <Section title="All feeds">
        <Table label="All feeds">
          <thead>
            <tr>
              <th scope="col">Feed</th>
              <th scope="col">Status</th>
              <th scope="col" className="num">Hours since newest file</th>
              <th scope="col">Newest file</th>
              <th scope="col" className="num">Stores</th>
            </tr>
          </thead>
          <tbody>
            {data.feeds.map((f, i) => (
              <tr key={`${f.banner}-${i}`}>
                <th scope="row" dir="auto">{f.banner}</th>
                <td>{f.status}</td>
                <td className="num">{f.hours === null ? '—' : f.hours.toFixed(1)}</td>
                <td className="small">{when(f.last_update)}</td>
                <td className="num">{count(f.stores)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>
    </>
  )
}
