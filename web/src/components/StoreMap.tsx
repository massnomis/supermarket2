import { useEffect, useState } from 'react'
import { api, count } from '../api'
import { countColor } from '../geo'
import MapView from './MapView'

type Filters = { town?: string; brand?: string; q?: string }

// Store points for a set of filters, optionally with the town and neighbourhood shading.
export default function StoreMap({
  label,
  filters = {},
  areas = false,
  height,
}: {
  label: string
  filters?: Filters
  areas?: boolean
  height?: number
}) {
  const [points, setPoints] = useState<{ lat: number; lon: number; banner: string; id: string }[] | null>(null)
  const [counts, setCounts] = useState<{ area_id: string; stores: number }[] | null>(null)
  const [max, setMax] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(filters)

  useEffect(() => {
    let live = true
    setError(null)
    const f = JSON.parse(key) as Filters
    api
      .mapStores(f)
      .then((d) => live && setPoints(d.points.map((p) => ({ lat: p.lat, lon: p.lon, banner: p.banner, id: p.id }))))
      .catch((e: Error) => live && setError(e.message))
    if (areas) {
      api
        .mapAreas(f)
        .then((d) => {
          if (!live) return
          setCounts(d.areas)
          setMax(Math.max(1, d.max))
        })
        .catch(() => live && setCounts([]))
    }
    return () => {
      live = false
    }
  }, [key, areas])

  if (error) return <p className="notice error">Couldn't load the map: {error}</p>
  if (!points) return <p className="muted">Loading map…</p>

  const fills: Record<string, string> = {}
  const note: Record<string, string> = {}
  for (const c of counts ?? []) {
    fills[c.area_id] = countColor(c.stores / max)
    note[c.area_id] = `${count(c.stores)} store${c.stores === 1 ? '' : 's'}`
  }

  return (
    <MapView
      label={label}
      height={height}
      outlines={areas}
      fills={areas ? fills : undefined}
      areaNote={areas ? note : undefined}
      dots={points.map((p) => ({ lat: p.lat, lon: p.lon, radius: 2.2, color: '#4ccb7a', title: p.banner }))}
      legend={areas ? <span className="small">Darker = fewer stores; brighter = more stores (up to {count(max)}).</span> : undefined}
    />
  )
}
