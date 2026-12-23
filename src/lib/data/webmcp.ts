"use server"

import { HttpTypes } from "@medusajs/types"
import config from "@theme"

import { sdk } from "@lib/config"
import { addToCart, retrieveCart } from "@lib/data/cart"
import { getRegion } from "@lib/data/regions"
import { soldByQuote } from "@lib/quote"
import { isHiddenProduct } from "@lib/util/hidden-products"
import { isVariantInStock } from "@lib/util/inventory"
import { isMarketCode, marketPath } from "@lib/util/market"

/**
 * The cart behind the WebMCP tools (theme.config.ts `webmcp`, modules/webmcp): the visitor's own cart, the one in
 * their cookie, so an agent in the browser and the visitor see the same cart. Server actions are public endpoints:
 * both answer `{ error }` while the feature is off, and neither ever throws (a tool that throws makes Chrome log an
 * error to the page's console).
 *
 * `agentAddToCart` follows the rules of the product page and of /checkout-link: no cart for a product sold by quote in
 * this market (theme.config.ts `product.quote`) or hidden from every public surface, none for a variant that is
 * sold out, and the quantity of one call is the product page's (1 to 10). Stock beyond that is the backend's check.
 */
const MAX_QUANTITY = 10

type AgentError = { error: string }
type AgentCart = {
  items: { variant_id: string | null; title: string; quantity: number; unit_price: number; total: number }[]
  item_count: number
  subtotal: number
  total: number
  currency: string
  cart_url: string
  checkout_url: string
}

const minorDigits = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2

function summary(cart: HttpTypes.StoreCart | null, market: string): AgentCart {
  const currency = (cart?.currency_code ?? "").toUpperCase()
  const factor = currency ? 10 ** minorDigits(currency) : 1
  const minor = (amount: number | null | undefined) => Math.round((amount ?? 0) * factor)
  const items = (cart?.items ?? []).map((item) => ({
    variant_id: item.variant_id ?? null,
    title: [item.product_title, item.variant_title && !/^default( variant)?$/i.test(item.variant_title) ? item.variant_title : null].filter(Boolean).join(" - "),
    quantity: item.quantity,
    unit_price: minor(item.unit_price),
    total: minor(item.total),
  }))
  return {
    items,
    item_count: items.reduce((n, i) => n + i.quantity, 0),
    subtotal: minor(cart?.item_subtotal),
    total: minor(cart?.total),
    currency,
    cart_url: marketPath(market, "/cart"),
    checkout_url: marketPath(market, "/checkout"),
  }
}

const marketOf = (countryCode: unknown) => (typeof countryCode === "string" && isMarketCode(countryCode.toLowerCase()) ? countryCode.toLowerCase() : null)

/** The visitor's cart: lines, totals in minor currency units, and the cart and checkout addresses (paths) */
export async function agentCart(countryCode: string): Promise<AgentCart | AgentError> {
  try {
    const market = marketOf(countryCode)
    if (!config.webmcp.enabled || !market) return { error: "Not available" }
    return summary(await retrieveCart(undefined, undefined, { fresh: true }), market)
  } catch {
    return { error: "The cart could not be read. Try again." }
  }
}

type Variant = Pick<HttpTypes.StoreProductVariant, "id" | "title" | "manage_inventory" | "allow_backorder" | "inventory_quantity">
type Product = Pick<HttpTypes.StoreProduct, "id" | "title" | "handle" | "metadata" | "categories"> & { variants?: Variant[] | null }

export async function agentAddToCart(input: { variantId: string; quantity: number; countryCode: string }): Promise<{ added: { variant_id: string; title: string; quantity: number }; cart: AgentCart } | AgentError> {
  try {
    const market = marketOf(input?.countryCode)
    if (!config.webmcp.enabled || !market) return { error: "Not available" }
    const variantId = typeof input.variantId === "string" ? input.variantId.trim() : ""
    if (!/^variant_[A-Za-z0-9]+$/.test(variantId)) return { error: "variant_id must be a variant ID from a product's `variants` (it starts with variant_), not a product ID or handle." }
    const quantity = Number(input.quantity ?? 1)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return { error: `quantity must be a whole number from 1 to ${MAX_QUANTITY}.` }

    const region = await getRegion(market)
    if (!region) return { error: "Not available" }

    // The Store API's own rules: published, in this sales channel, priced for this region
    const { products } = await sdk.client.fetch<{ products: Product[] }>("/store/products", {
      method: "GET",
      query: { variants: { id: [variantId] }, region_id: region.id, fields: "id,title,handle,+metadata,categories.handle,variants.id,variants.title,variants.manage_inventory,variants.allow_backorder,+variants.inventory_quantity", limit: 1 },
      cache: "no-store",
    })
    const product = products?.[0]
    const variant = product?.variants?.find((v) => v.id === variantId)
    if (!product || !variant || isHiddenProduct(product)) return { error: "That variant does not exist or is not sold in this market." }
    if (soldByQuote(product, market)) return { error: `"${product.title}" is made to order and sold by quote in this market; it cannot be added to the cart. Send the buyer to its product page to request a quote.` }
    if (!isVariantInStock(variant as HttpTypes.StoreProductVariant)) return { error: `"${product.title}" is sold out in that variant.` }

    try {
      await addToCart({ variantId, quantity, countryCode: market })
    } catch {
      return { error: "The store refused to add it, most likely because fewer are in stock than asked for. Try a smaller quantity." }
    }
    const title = [product.title, variant.title && !/^default( variant)?$/i.test(variant.title) ? variant.title : null].filter(Boolean).join(" - ")
    return { added: { variant_id: variantId, title, quantity }, cart: summary(await retrieveCart(undefined, undefined, { fresh: true }), market) }
  } catch {
    return { error: "It could not be added to the cart. Try again." }
  }
}
