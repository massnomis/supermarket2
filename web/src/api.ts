// Typed calls to the supermarket2 API. Every value rendered is plain data; React escapes it.

export type Json = Record<string, unknown>

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(path, { headers: { Accept: 'application/json' } })
  if (!r.ok) {
    let detail = `HTTP ${r.status}`
    try {
      const body = (await r.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      /* keep the status text */
    }
    throw new ApiError(r.status, detail)
  }
  return (await r.json()) as T
}

export type Overview = {
  chains: number
  live_chains: number
  stores: number
  towns: number
  pipeline_status: string
  stale_feeds: number
  live_days: number
}

export type SearchItem = { barcode: string; name: string; manufacturer: string; feeds: number }

export type Banner = {
  banner: string
  brand: string
  stores: number
  min: number | null
  median: number | null
  max: number | null
  vs_typical: number | null
}

export type ProductStore = {
  store_id: string
  banner: string
  brand: string
  store_name: string
  city_en: string
  city_key: string
  price: number
}

export type Product = {
  barcode: string
  name: string
  manufacturer: string
  stats: { typical: number; min: number; max: number; stores: number; banners: number }
  cheapest: { banner: string; store: string; city: string; price: number }
  banners: Banner[]
  stores: ProductStore[]
}

export type Deal = {
  barcode: string
  name: string
  name_en: string
  category: string
  price: number
  typical: number
  off: number
  save: number
  banner: string
  store_name: string
  city_en: string
  city: string
  unit: string
  kind: string
  updated: string | null
}

export type IndexRow = {
  banner: string
  brand: string
  items: number
  stores: number
  index: number
  vs_typical: number
}

export type Brand = {
  brand: string
  stores: number
  banners: number
  cities: number
  per_store: number
  last_update: string | null
  live: boolean
}

export type Feed = {
  banner: string
  status: string
  hours: number | null
  last_update: string | null
  stores: number
  listings_now: number
  price_rows: number
  promo_rows: number
}

export type StoreRow = {
  store_id: string
  banner: string
  brand: string
  store_name: string
  address: string
  city: string
  city_en: string
  postal: number | null
  store_number: number | null
  lat: number | null
  lon: number | null
  last_seen: string | null
  location_how: string
}

export type WholesaleItem = { product_id: number; item: string; variety: string; grade: string; basis: string; price: number; change: number; vs_year: number; name: string; key: string; category: string }

export const api = {
  overview: () => getJson<Overview>('/api/overview'),
  search: (q: string) =>
    getJson<{ query: string; count: number; results: SearchItem[] }>(`/api/search?q=${encodeURIComponent(q)}`),
  product: (barcode: string) => getJson<Product>(`/api/products/${encodeURIComponent(barcode)}`),
  productDeals: (barcode: string) =>
    getJson<{ deals: Json[] }>(`/api/products/${encodeURIComponent(barcode)}/deals`),
  storePrice: (storeId: string, barcode: string) =>
    getJson<Json>(`/api/stores/${encodeURIComponent(storeId)}/price?barcode=${encodeURIComponent(barcode)}`),
  index: (minStores: number) =>
    getJson<{ count: number; rows: IndexRow[] }>(`/api/index?min_stores=${minStores}`),
  deals: (minOff: number, kind: string) =>
    getJson<{ count: number; deals: Deal[]; banner_deals: Json[]; promos: Json[] }>(
      `/api/deals?min_off=${minOff}&kind=${kind}`,
    ),
  brands: () => getJson<{ count: number; live_days: number; brands: Brand[] }>('/api/brands'),
  brand: (name: string) =>
    getJson<{
      brand: string
      stores: number
      banners_count: number
      towns_count: number
      per_store: number
      last_update: string | null
      live: boolean
      banners: Json[]
      towns: { area: string; stores: number; places: string; lat: number | null; lon: number | null }[]
      staples_index: IndexRow[]
      warnings: string[]
    }>(`/api/brands/${encodeURIComponent(name)}`),
  stores: (params: { town?: string; brand?: string; q?: string }) => {
    const qs = new URLSearchParams()
    if (params.town) qs.set('town', params.town)
    if (params.brand) qs.set('brand', params.brand)
    if (params.q) qs.set('q', params.q)
    return getJson<{
      count: number
      towns_count: number
      chains_count: number
      banners_count: number
      town_options: { city: string; city_en: string; count: number }[]
      by_banner: { banner: string; stores: number }[]
      stores: StoreRow[]
      truncated: boolean
    }>(`/api/stores?${qs.toString()}`)
  },
  meat: (aisle: string) =>
    getJson<{
      aisle: string
      aisles: { key: string; label: string }[]
      products_count: number
      min_products?: number
      banners: Json[]
      products: Json[]
      towns: Json[]
    }>(`/api/meat?aisle=${encodeURIComponent(aisle)}`),
  assortment: () =>
    getJson<
      | { ready: false; message: string }
      | {
          ready: true
          items_compared: number | null
          banners_profiled: number
          stores_profiled: number
          min_profile_stores: number
          tiers: Record<string, number>
          tier_rules: { discount_at: number; premium_at: number }
          has_store_prices: boolean
          differences: string[]
          banners: (Json & { banner: string; ranked: boolean })[]
          aisles: string[]
          grid: { banner: string; cells: Record<string, number | null> }[]
          stores: Json[]
        }
    >('/api/assortment'),
  wholesale: () =>
    getJson<
      | { ready: false; message: string }
      | {
          ready: true
          survey_date: string | null
          items: number
          up: number
          down: number
          latest: WholesaleItem[]
          movers_up: WholesaleItem[]
          movers_down: WholesaleItem[]
          index: { date: string; index: number; products: number }[]
          markup: Json[]
        }
    >('/api/wholesale'),
  wholesaleHistory: (productId: number) =>
    getJson<{ points: Json[] }>(`/api/wholesale/${productId}/history?period=monthly`),
  pipeline: () =>
    getJson<{
      status: string
      newest_file: string | null
      last_processed: string | null
      total_chains: number
      counts: Record<string, number>
      live_days: number
      totals: { price_rows: number; listings_now: number; promo_rows: number; stores: number }
      feeds: Feed[]
      stale: Json[]
      files_per_hour: Json[]
      rows_per_hour: Json[]
      timeline_errors: string[]
    }>('/api/pipeline'),
}

const shekel = new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' })
export const money = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : shekel.format(v)
export const pct = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`
export const count = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : v.toLocaleString('en')
export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
