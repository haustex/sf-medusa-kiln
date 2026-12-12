/**
 * The checkout link (theme.config.ts `checkoutLink`): /checkout-link?products=SKU1:2,SKU2:1&coupon=CODE fills a new
 * cart and opens the checkout. It is the "checkout URL" Meta (Facebook and Instagram shops) calls, and works for
 * any channel that can build such a link. This file is the part without Next or Medusa: reading the parameters and
 * counting requests. The route is src/app/[countryCode]/(main)/checkout-link/route.ts.
 */
export const MAX_ENTRIES = 50
export const MAX_QUANTITY = 99
const MAX_ID_LENGTH = 100

export type LinkEntry = { id: string; quantity: number }

/**
 * "SKU1:2,SKU2:1" → entries. `raw` is the decoded value (URLSearchParams already turned %3A and %2C back).
 * Malformed entries are skipped, an id that occurs twice is added up, quantities are capped at MAX_QUANTITY, and
 * at most MAX_ENTRIES different ids are read. An id is everything before the LAST colon, so it may not hold a comma.
 */
export function parseProducts(raw: string | null | undefined): LinkEntry[] {
  const byId = new Map<string, number>()
  for (const part of (raw ?? "").split(",")) {
    const at = part.lastIndexOf(":")
    if (at <= 0) continue
    const id = part.slice(0, at).trim()
    const n = part.slice(at + 1).trim()
    if (!id || id.length > MAX_ID_LENGTH || !/^\d{1,4}$/.test(n)) continue
    const quantity = parseInt(n, 10)
    if (quantity < 1) continue
    if (!byId.has(id) && byId.size >= MAX_ENTRIES) continue
    byId.set(id, Math.min((byId.get(id) ?? 0) + quantity, MAX_QUANTITY))
  }
  return Array.from(byId, ([id, quantity]) => ({ id, quantity }))
}

/** A coupon code as it may be passed on: trimmed, at most 64 characters, null when empty */
export const cleanCoupon = (raw: string | null | undefined): string | null => {
  const code = (raw ?? "").trim()
  return code && code.length <= 64 ? code : null
}

/** `cart_origin` (facebook, instagram, meta_shops, …) as a short plain word, or null */
export const cleanOrigin = (raw: string | null | undefined): string | null => (/^[A-Za-z0-9_-]{1,32}$/.test(raw ?? "") ? (raw as string).toLowerCase() : null)

/** The parameters passed on to the page the visitor lands on: where the visit came from */
export const TRACKING_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "cart_origin"]

export function trackingQuery(params: URLSearchParams): string {
  const out = new URLSearchParams()
  for (const name of TRACKING_PARAMS) {
    const value = params.get(name)
    if (value && value.length <= 500) out.set(name, value)
  }
  return out.toString()
}

/* ------------------------------------------------------------------ rate limit (per server process, in memory) */

const hits = new Map<string, { count: number; resetAt: number }>()
const MAX_KEYS = 5000

/**
 * Counts one request of `key` (the visitor's address). Returns 0 when it may pass, else the seconds to wait.
 * `max` requests per `windowSeconds`; max 0 switches the limit off.
 */
export function rateLimit(key: string, max: number, windowSeconds: number, now = Date.now()): number {
  if (!(max > 0) || !(windowSeconds > 0)) return 0
  const entry = hits.get(key)
  if (!entry || entry.resetAt <= now) {
    if (hits.size >= MAX_KEYS) {
      hits.forEach((v, k) => v.resetAt <= now && hits.delete(k))
      if (hits.size >= MAX_KEYS) hits.clear()
    }
    hits.set(key, { count: 1, resetAt: now + windowSeconds * 1000 })
    return 0
  }
  entry.count += 1
  return entry.count > max ? Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) : 0
}

export const resetRateLimit = () => hits.clear()
