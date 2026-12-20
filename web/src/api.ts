// Typed calls to the supermarket2 API. Every value rendered from here is plain data:
// React escapes it, so upstream text cannot inject markup.

export type SearchItem = { barcode: string; name: string; manufacturer: string }
export type Chain = { id: string | null; name: string; code: string; stores: number }
export type StorePrice = { name: string; city: string; price: number | null; on_sale: boolean }
export type ChainPrice = {
  id: string | null
  name: string
  code: string
  stores: number
  min: number | null
  max: number | null
  avg: number | null
  cheapest_store: StorePrice | null
}
export type Product = {
  barcode: string
  name: string
  manufacturer: string
  cheapest: (StorePrice & { chain: string }) | null
  stats: { min: number | null; max: number | null; avg: number | null; stores: number | null; chains: number | null }
  chains: ChainPrice[]
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(path, { headers: { Accept: 'application/json' } })
  if (!r.ok) {
    let detail = `HTTP ${r.status}`
    try {
      const body = await r.json()
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      /* keep the status text */
    }
    throw new ApiError(r.status, detail)
  }
  return r.json() as Promise<T>
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const api = {
  chains: () => getJson<{ count: number; chains: Chain[] }>('/api/chains'),
  search: (q: string) =>
    getJson<{ query: string; results: SearchItem[] }>(`/api/search?q=${encodeURIComponent(q)}`),
  product: (barcode: string) => getJson<Product>(`/api/products/${encodeURIComponent(barcode)}`),
}

const shekel = new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' })
export const money = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : shekel.format(v)
