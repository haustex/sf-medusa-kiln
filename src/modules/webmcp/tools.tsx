"use client"

import { useRouter } from "next/navigation"
import { useWebMCP } from "use-webmcp-tool"

import { agentAddToCart, agentCart } from "@lib/data/webmcp"
import { notifyCartUpdated, openCart } from "@lib/util/cart-events"

export type WebMcpToolsProps = {
  /** The market of the page (`us`, `id`; also its country code): whose cart and prices */
  market: string
  /** theme.config.ts `webmcp.catalogBase`; empty = no catalogue tools */
  catalogBase: string
  storeName: string
  /** The checkout (no cart panel there): after add_to_cart the page itself is read again, so it shows the new line and totals */
  refresh?: boolean
}

type Args = Record<string, unknown>
type Run = (args: Args, signal?: AbortSignal) => Promise<unknown>

const FAILED = { error: "The request failed. Try again." }

/** A tool never throws: Chrome writes a thrown error to the page's console. Every failure is returned as `{ error }`. */
const safe =
  (run: Run) =>
  async (args: Args, options?: { signal?: AbortSignal }) => {
    try {
      return (await run(args && typeof args === "object" ? args : {}, options?.signal)) ?? FAILED
    } catch {
      return options?.signal?.aborted ? { error: "Cancelled." } : FAILED
    }
  }

const READS = { readOnlyHint: true }

/** The shop's WebMCP tools, registered while this component is mounted (loaded by ./index only where the API exists) */
export default function WebMcpTools({ market, catalogBase, storeName, refresh }: WebMcpToolsProps) {
  const router = useRouter()
  const base = catalogBase.replace(/\/$/, "")
  const context = { address_country: market.toUpperCase() }

  const catalog = async (path: string, body: Args, signal?: AbortSignal) => {
    const res = await fetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal })
    if (res.status === 429) return { error: `Too many requests. Retry after ${res.headers.get("Retry-After") ?? "60"} s.` }
    const data = await res.json().catch(() => null)
    if (!res.ok) return { error: data?.messages?.[0]?.content ?? "The catalogue could not be read. Try again." }
    return data ?? FAILED
  }

  useWebMCP<Args, unknown>({
    name: "search_catalog",
    enabled: !!base,
    description: `Search ${storeName}'s products by keyword; use it first, when the visitor describes what they want. An empty query lists the catalogue. Returns products with title, description, URL, variants (their IDs are what add_to_cart takes), prices in minor currency units for this page's market, and availability, plus a cursor for the next page.`,
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 200, description: "Keywords. Leave empty to list all products." },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Products per page." },
        cursor: { type: "string", description: "The cursor returned with the previous page." },
      },
    },
    annotations: READS,
    execute: safe((a, signal) => catalog("/catalog/search", { query: typeof a.query === "string" ? a.query : "", pagination: { limit: a.limit, cursor: a.cursor }, context }, signal)),
  })

  useWebMCP<Args, unknown>({
    name: "get_product",
    enabled: !!base,
    description: "Get one product by product ID, variant ID or handle (the last part of a product URL); use it when the visitor asks about a specific product: sizes, price, stock. Returns the product with all variants, prices in minor currency units for this page's market and availability, or a not-found message.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "Product ID, variant ID or product handle." } }, required: ["id"] },
    annotations: READS,
    execute: safe(async (a, signal) => (typeof a.id === "string" && a.id.trim() ? catalog("/catalog/lookup", { ids: [a.id.trim()], context }, signal) : { error: "id is required: a product ID, variant ID or product handle." })),
  })

  useWebMCP<Args, unknown>({
    name: "add_to_cart",
    description: "Add a product variant to the visitor's own cart on this site and show it to them (the cart panel opens); use it once the visitor has chosen a product and a variant. It adds to what is already in the cart and takes no payment. Returns the added line and the whole cart with totals in minor currency units. Products that are sold out, or made to order and sold by quote, are refused with the reason.",
    inputSchema: {
      type: "object",
      properties: {
        variant_id: { type: "string", description: "Variant ID from a product's `variants` (starts with variant_), not the product ID." },
        quantity: { type: "integer", minimum: 1, maximum: 10, description: "Units to add. Defaults to 1." },
      },
      required: ["variant_id"],
    },
    execute: safe(async (a) => {
      const result = await agentAddToCart({ variantId: String(a.variant_id ?? ""), quantity: a.quantity === undefined ? 1 : Number(a.quantity), countryCode: market })
      if (result && !("error" in result)) {
        notifyCartUpdated()
        if (refresh) router.refresh()
        else openCart()
      }
      return result
    }),
  })

  useWebMCP<Args, unknown>({
    name: "get_cart",
    description: "Read the visitor's own cart on this site; use it to tell them what is in it and what it costs before checkout. Returns the lines, the number of items, subtotal and total in minor currency units, and the addresses of the cart and checkout pages.",
    inputSchema: { type: "object", properties: {} },
    annotations: READS,
    execute: safe(() => agentCart(market)),
  })

  useWebMCP<Args, unknown>({
    name: "start_checkout",
    description: "Take the visitor to the checkout page with their current cart; use it when they say they are ready to pay. It only navigates this tab: the visitor enters the address, picks delivery and pays there themselves, and no order is placed by this tool. Refused while the cart is empty. Returns the checkout address.",
    inputSchema: { type: "object", properties: {} },
    execute: safe(async () => {
      const cart = await agentCart(market)
      if ("error" in cart) return cart
      if (!cart.item_count) return { error: "The cart is empty. Add a product with add_to_cart first." }
      const url = new URL(cart.checkout_url, window.location.origin).toString()
      if (window.location.pathname === new URL(url).pathname) return { checkout_url: url, navigating: false, item_count: cart.item_count, note: "The visitor is already on the checkout page." }
      // after the answer has gone back: a navigation ends this document and its tools
      window.setTimeout(() => window.location.assign(url), 400)
      return { checkout_url: url, navigating: true, item_count: cart.item_count }
    }),
  })

  return null
}
