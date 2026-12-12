import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"
import config from "@theme"

import { cleanCoupon, cleanOrigin, parseProducts, rateLimit, trackingQuery, type LinkEntry } from "@lib/checkout-link"
import { sdk } from "@lib/config"
import { getAuthHeaders } from "@lib/data/cookies"
import { getRegion } from "@lib/data/regions"
import { soldByQuote } from "@lib/quote"
import { LINK_NOTICE_KEY, type LinkNotice } from "@lib/util/cart-notice"
import { isHiddenProduct } from "@lib/util/hidden-products"
import { ALWAYS_PREFIX, DEFAULT_MARKET, MARKET_CODES, MARKETS, marketPath } from "@lib/util/market"
import { activateCart } from "@lib/util/server-cart"
import { getRequestOrigin } from "@lib/util/site"

/**
 * GET /checkout-link?products=SKU1:2,SKU2:1&coupon=CODE (theme.config.ts `checkoutLink`, off by default): a new
 * cart with those products, the coupon applied, then the checkout. This is the "checkout URL" of Meta's shops
 * (Facebook, Instagram), and any other channel can build the same link. The market is the one in the address:
 * /checkout-link is the default market, /id/checkout-link the market `id`.
 *
 * - `products`: `id:quantity` pairs separated by commas. An id is a variant's SKU (what medusa-product-feeds writes
 *   as the feed `id`) or a variant id (`variant_…`, the feed id of a variant without SKU).
 * - The visitor's cart is replaced, not added to: a channel sends the whole cart every time. The old cart is left
 *   as it is in the backend; only the cookie points to the new one.
 * - Everything fine → the checkout. A product that could not be added (unknown, not sold in this market, out of
 *   stock, sold by quote there: theme.config.ts `product.quote`) or a coupon that was refused → the cart page, which says so. No readable product at all → the cart
 *   page, and nothing is created.
 * - utm_*, fbclid and cart_origin are passed on to the page the visitor lands on; the cart's metadata keeps
 *   `source: "checkout-link"` and `cart_origin`.
 * - `countryHeader`: on the default market's unprefixed address only, a visitor whose country (as that header
 *   says) is another market's code is sent to that market's /checkout-link with every parameter. The one place
 *   in the theme where the visitor's country chooses a market: a channel can register a single address.
 * - `rateLimit`: requests per visitor address (`ipHeader`) and window; over it → 429.
 */
export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" }
const FIELDS = "id,sku,title,product_id"

type Variant = { id: string; sku?: string | null; title?: string | null; product_id?: string | null }

const isVariantId = (id: string) => /^variant_[A-Za-z0-9]+$/.test(id)

/** The variants behind the ids, in this region's sales channel and published only (the Store API's own rules) */
async function findVariants(entries: LinkEntry[], regionId: string): Promise<Map<string, Variant>> {
  const found = new Map<string, Variant>()
  const list = (filter: Record<string, string[]>) =>
    sdk.client
      .fetch<{ variants: Variant[] }>("/store/product-variants", { method: "GET", query: { ...filter, region_id: regionId, fields: FIELDS, limit: 100 }, cache: "no-store" })
      .then((r) => r.variants ?? [])
      .catch(() => [] as Variant[])
  const skus = entries.filter((e) => !isVariantId(e.id)).map((e) => e.id)
  const ids = entries.filter((e) => isVariantId(e.id)).map((e) => e.id)
  const [bySku, byId] = await Promise.all([skus.length ? list({ sku: skus }) : [], ids.length ? list({ id: ids }) : []])
  for (const v of bySku) if (v.sku && !found.has(v.sku)) found.set(v.sku, v)
  for (const v of byId) found.set(v.id, v)
  return found
}

type Product = Pick<HttpTypes.StoreProduct, "id" | "title" | "handle" | "metadata" | "categories">

/** The products of the variants: their titles, and what decides whether they have a cart at all (lib/quote, hidden) */
async function productsOf(variants: Variant[], regionId: string): Promise<Map<string, Product>> {
  const ids = Array.from(new Set(variants.map((v) => v.product_id).filter((id): id is string => !!id)))
  const products = new Map<string, Product>()
  if (!ids.length) return products
  await sdk.client
    .fetch<{ products: Product[] }>("/store/products", { method: "GET", query: { id: ids, region_id: regionId, fields: "id,title,handle,+metadata,categories.handle", limit: 100 }, cache: "no-store" })
    .then((r) => r.products.forEach((p) => products.set(p.id, p)))
    .catch(() => undefined)
  return products
}

/** "Oak serving board (Small)"; the SKU when the product is unknown */
function nameOf(variant: Variant, product: Product | undefined): string {
  const title = product?.title
  return (title && variant.title && !/^default( variant)?$/i.test(variant.title) ? `${title} (${variant.title})` : title) || variant.sku || variant.id
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ countryCode: string }> }) {
  const settings = config.checkoutLink
  if (!settings.enabled) return new NextResponse("Not found", { status: 404, headers: NO_STORE })

  const market = (await params).countryCode.toLowerCase()
  const query = req.nextUrl.searchParams
  const origin = getRequestOrigin(req)
  const to = (code: string, path: string, search = "") => NextResponse.redirect(`${origin}${marketPath(code, path)}${search ? `?${search}` : ""}`, { status: 302, headers: NO_STORE })

  // One address for every country: the default market's /checkout-link passes visitors of another market on
  if (settings.countryHeader && !ALWAYS_PREFIX && market === DEFAULT_MARKET) {
    const country = req.headers.get(settings.countryHeader)?.trim().toLowerCase() ?? ""
    const other = MARKET_CODES.find((code) => code !== DEFAULT_MARKET && MARKETS[code].countryCode === country)
    if (other) return to(other, "/checkout-link", query.toString())
  }

  const entries = parseProducts(query.get("products"))
  const tracking = trackingQuery(query)
  if (!entries.length) return to(market, "/cart", tracking)

  const ip = (settings.ipHeader && req.headers.get(settings.ipHeader)?.split(",")[0].trim()) || "unknown"
  const wait = rateLimit(ip, settings.rateLimit.max, settings.rateLimit.windowSeconds)
  if (wait) return new NextResponse("Too many requests", { status: 429, headers: { ...NO_STORE, "Retry-After": String(wait) } })

  const region = await getRegion(market)
  if (!region) return new NextResponse("Not found", { status: 404, headers: NO_STORE })

  const coupon = cleanCoupon(query.get("coupon"))
  const cartOrigin = cleanOrigin(query.get("cart_origin"))
  const headers = { ...(await getAuthHeaders()) }
  const variants = await findVariants(entries, region.id)
  const products = await productsOf(Array.from(variants.values()), region.id)

  let cart: HttpTypes.StoreCart
  try {
    cart = (
      await sdk.store.cart.create(
        { region_id: region.id, locale: MARKETS[market].locale, metadata: { source: "checkout-link", ...(cartOrigin ? { cart_origin: cartOrigin } : {}) } } as HttpTypes.StoreCreateCart,
        {},
        headers
      )
    ).cart
  } catch (e) {
    console.error("[checkout-link] cart create failed:", e instanceof Error ? e.message : e)
    return to(market, "/cart", tracking)
  }

  // one after the other: the cart is locked while a line is added
  const failed: string[] = []
  let added = 0
  for (const entry of entries) {
    const variant = variants.get(entry.id)
    if (!variant) {
      failed.push(entry.id)
      continue
    }
    const product = variant.product_id ? products.get(variant.product_id) : undefined
    // no cart for products sold by quote in this market (theme.config.ts product.quote) or kept off every public surface
    if (!product || soldByQuote(product, market) || isHiddenProduct(product)) {
      failed.push(product && !isHiddenProduct(product) ? nameOf(variant, product) : entry.id)
      continue
    }
    try {
      await sdk.store.cart.createLineItem(cart.id, { variant_id: variant.id, quantity: entry.quantity }, {}, headers)
      added += 1
    } catch {
      failed.push(nameOf(variant, product))
    }
  }

  let couponRefused: string | null = null
  if (coupon) {
    const applied = await sdk.store.cart
      .update(cart.id, { promo_codes: [coupon] }, { fields: "id,*promotions" }, headers)
      .then(({ cart: c }) => (c.promotions ?? []).some((p) => p.code?.toLowerCase() === coupon.toLowerCase()))
      .catch(() => false)
    if (!applied) couponRefused = coupon
  }

  const problem = failed.length > 0 || !!couponRefused
  if (problem) {
    const notice: LinkNotice = { items: failed, coupon: couponRefused }
    await sdk.store.cart
      .update(cart.id, { metadata: { ...(cart.metadata ?? {}), [LINK_NOTICE_KEY]: notice } }, {}, headers)
      .catch((e) => console.error("[checkout-link] notice not saved:", e instanceof Error ? e.message : e))
  }

  await activateCart(cart.id)
  return to(market, problem || !added ? "/cart" : "/checkout", tracking)
}
