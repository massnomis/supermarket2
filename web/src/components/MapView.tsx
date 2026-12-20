import { useEffect, useState, type ReactNode } from 'react'
import { featurePath, loadOutlines, osmTiles, project, viewFor, type Geo } from '../geo'

export type Dot = {
  lat: number
  lon: number
  color?: string
  radius?: number
  title?: string
  href?: string
}

type Props = {
  label: string
  dots?: Dot[]
  // Area outlines (town and neighbourhood shapes), each with an optional fill and tooltip.
  outlines?: boolean
  fills?: Record<string, string>
  // Extra text per area (for example a store count), shown after the area's name.
  areaNote?: Record<string, string>
  legend?: ReactNode
  height?: number
  // Draw OpenStreetMap street tiles under the map (on by default).
  tiles?: boolean
  // Clicking an area outline picks it (the page lists the same areas in a control, for keyboard use).
  onAreaClick?: (areaId: string) => void
  selectedArea?: string | null
  // Where the outlines come from (default: the town shapes).
  outlineUrl?: string
}

// An SVG map: outlines and points only. Dots and outlines have hover titles; the list on the
// page beside the map carries the same numbers for keyboard and screen reader users.
export default function MapView({ label, dots = [], outlines = false, fills, areaNote, legend, height = 420, tiles = true, onAreaClick, selectedArea, outlineUrl = '/api/geo/areas' }: Props) {
  const [geo, setGeo] = useState<Geo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!outlines) return
    let live = true
    loadOutlines(outlineUrl)
      .then((g) => live && setGeo(g))
      .catch((e: Error) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [outlines, outlineUrl])

  const view = viewFor(dots)
  // Sizes are given in screen pixels and converted to map units (about 560 px across).
  const u = view.w / 560
  const tileList = tiles ? osmTiles(view) : []
  const shown = dots.length
  return (
    <figure className="map" role="group" aria-label={label}>
      <svg
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ height }}
        role="img"
        aria-label={`${label}. ${shown} point${shown === 1 ? '' : 's'}.`}
      >
        {tileList.length > 0 && (
          <g className="map-tiles" aria-hidden="true">
            {tileList.map((t) => (
              <image key={t.key} href={t.url} x={t.x} y={t.y} width={t.size} height={t.size} preserveAspectRatio="none" />
            ))}
          </g>
        )}
        {geo &&
          geo.features.map((f) => (
            <path
              key={f.properties.area_id}
              d={featurePath(f.geometry)}
              fill={fills?.[f.properties.area_id] ?? (tiles ? 'rgb(20, 20, 20)' : '#1b1b1b')}
              fillOpacity={tiles ? 0.55 : 1}
              stroke={f.properties.area_id === selectedArea ? '#ffffff' : '#3a3a3a'}
              strokeWidth={(f.properties.area_id === selectedArea ? 2.4 : 0.8) * u}
              fillRule="evenodd"
              className={onAreaClick ? 'map-area picks' : 'map-area'}
              onClick={onAreaClick ? () => onAreaClick(f.properties.area_id) : undefined}
            >
              <title>
                {(f.properties.name_en || f.properties.name_he || '') +
                  (areaNote?.[f.properties.area_id] ? ` · ${areaNote[f.properties.area_id]}` : '')}
              </title>
            </path>
          ))}
        {dots.map((d, i) => {
          const [x, y] = project(d.lon, d.lat)
          const r = (d.radius ?? 3) * u
          const circle = (
            <circle cx={x} cy={y} r={r} fill={d.color ?? '#4ccb7a'} stroke="#0b0b0b" strokeWidth={0.4 * u}>
              {d.title && <title>{d.title}</title>}
            </circle>
          )
          return d.href ? (
            <a key={i} href={d.href}>
              {circle}
            </a>
          ) : (
            <g key={i}>{circle}</g>
          )
        })}
      </svg>
      <figcaption className="map-foot">
        {error && <span className="bad-text">Area outlines are unavailable ({error}). Points are still shown.</span>}
        {!error && outlines && !geo && <span className="muted">Loading outlines…</span>}
        {legend}
        {tiles && (
          <a className="small" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            © OpenStreetMap contributors
          </a>
        )}
        <span className="muted small">Hover for details.</span>
      </figcaption>
    </figure>
  )
}
