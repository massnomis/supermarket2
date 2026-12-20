// Map helpers: Mercator projection, outline loading and colour scales. No map tiles are
// fetched from third parties: the map draws area outlines and points as plain SVG.

export type Ring = [number, number][]
export type Geo = {
  type: 'FeatureCollection'
  features: {
    properties: { area_id: string; name_en?: string; name_he?: string; full_he?: string }
    geometry: { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] }
  }[]
}

// Israel, roughly: the default view when a page has no points of its own.
export const ISRAEL = { west: 34.2, east: 35.95, south: 29.45, north: 33.35 }

// Outline sources by URL (the town shapes, or the neighbourhood shapes of a chosen town).
const outlinePromises = new Map<string, Promise<Geo>>()
export function loadOutlines(url: string): Promise<Geo> {
  let promise = outlinePromises.get(url)
  if (!promise) {
    promise = fetch(url, { headers: { Accept: 'application/geo+json' } }).then((r) => {
      if (!r.ok) throw new Error(`outlines HTTP ${r.status}`)
      return r.json() as Promise<Geo>
    })
    promise.catch(() => outlinePromises.delete(url))
    outlinePromises.set(url, promise)
  }
  return promise
}

export function loadAreas(): Promise<Geo> {
  return loadOutlines('/api/geo/areas')
}

// Mercator, in the same units as longitude/latitude scaled to a 1000-wide canvas.
export function project(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * 1000
  const rad = (lat * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(Math.PI / 4 + rad / 2)) / Math.PI) / 2) * 1000
  return [x, y]
}

export function ringPath(ring: Ring): string {
  return (
    ring
      .map(([lon, lat], i) => {
        const [x, y] = project(lon, lat)
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`
      })
      .join('') + 'Z'
  )
}

export function featurePath(geometry: Geo['features'][number]['geometry']): string {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.map((poly) => poly.map(ringPath).join('')).join('')
}

// Bounds in projected units, from points plus padding; falls back to Israel.
export function viewFor(points: { lat: number; lon: number }[]): { x: number; y: number; w: number; h: number } {
  let box = projectedBox(ISRAEL.west, ISRAEL.east, ISRAEL.south, ISRAEL.north)
  if (points.length > 0) {
    const xs = points.map((p) => project(p.lon, p.lat))
    const minX = Math.min(...xs.map((p) => p[0]))
    const maxX = Math.max(...xs.map((p) => p[0]))
    const minY = Math.min(...xs.map((p) => p[1]))
    const maxY = Math.max(...xs.map((p) => p[1]))
    // Units are 1000 across the world, so 1.2 is about half a degree: enough margin, not a country.
    const padX = Math.max(1.2, (maxX - minX) * 0.08)
    const padY = Math.max(1.2, (maxY - minY) * 0.08)
    box = { minX: minX - padX, maxX: maxX + padX, minY: minY - padY, maxY: maxY + padY }
  }
  return { x: box.minX, y: box.minY, w: box.maxX - box.minX, h: box.maxY - box.minY }
}

function projectedBox(west: number, east: number, south: number, north: number) {
  const [x0, y0] = project(west, north)
  const [x1, y1] = project(east, south)
  return { minX: x0, maxX: x1, minY: y0, maxY: y1 }
}

// Colour scales. Values are fractions in [0, 1]; null is a neutral grey.
const GREEN = [76, 203, 122]
const GREY = [110, 110, 110]
const RED = [229, 72, 77]
const DARK = [24, 52, 36]

function mix(a: number[], b: number[], t: number): string {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}

// Cheap (green) to dear (red) through grey.
export function priceColor(t: number | null): string {
  if (t === null || !Number.isFinite(t)) return '#6b6b6b'
  const x = Math.min(1, Math.max(0, t))
  return x < 0.5 ? mix(GREEN, GREY, x * 2) : mix(GREY, RED, (x - 0.5) * 2)
}

// Dark to bright green, for "how many stores" shading.
export function countColor(t: number): string {
  return mix(DARK, GREEN, Math.min(1, Math.max(0, t)))
}

// A point from a row: the placed dot when the feed gives one, else the store's own location.
export function pointOf(row: Record<string, unknown>): { lat: number; lon: number } | null {
  const pick = (a: unknown, b: unknown) => {
    const lat = Number(a)
    const lon = Number(b)
    return a !== null && a !== undefined && b !== null && b !== undefined && Number.isFinite(lat) && Number.isFinite(lon)
      ? { lat, lon }
      : null
  }
  return pick(row.dot_lat, row.dot_lon) ?? pick(row.lat, row.lon)
}

// OpenStreetMap "standard" raster tiles, laid out in the same projected units as the map.
// A tile at zoom z covers 1000 / 2^z units; zoom is chosen so about three tiles span the view.
export type Tile = { key: string; url: string; x: number; y: number; size: number }

export function osmTiles(view: { x: number; y: number; w: number; h: number }): Tile[] {
  let z = Math.min(17, Math.max(1, Math.round(Math.log2(3000 / view.w))))
  for (;;) {
    const n = 2 ** z
    const size = 1000 / n
    const x0 = Math.max(0, Math.floor(view.x / size))
    const x1 = Math.min(n - 1, Math.floor((view.x + view.w) / size))
    const y0 = Math.max(0, Math.floor(view.y / size))
    const y1 = Math.min(n - 1, Math.floor((view.y + view.h) / size))
    const count = (x1 - x0 + 1) * (y1 - y0 + 1)
    if (count <= 64 || z === 1) {
      const tiles: Tile[] = []
      for (let tx = x0; tx <= x1; tx++)
        for (let ty = y0; ty <= y1; ty++)
          tiles.push({
            key: `${z}/${tx}/${ty}`,
            url: `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`,
            x: tx * size,
            y: ty * size,
            size,
          })
      return tiles
    }
    z -= 1
  }
}

// The bounding box (in projected units) of the outlines whose area_id is in `ids`, or null.
export function boundsOf(geo: Geo, ids: string[]): { minX: number; maxX: number; minY: number; maxY: number } | null {
  const want = new Set(ids)
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  const takeRing = (ring: Ring) => {
    for (const [lon, lat] of ring) {
      const [x, y] = project(lon, lat)
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  for (const f of geo.features) {
    if (!want.has(f.properties.area_id)) continue
    if (f.geometry.type === 'Polygon') f.geometry.coordinates.forEach(takeRing)
    else f.geometry.coordinates.forEach((poly) => poly.forEach(takeRing))
  }
  return Number.isFinite(minX) ? { minX, maxX, minY, maxY } : null
}
