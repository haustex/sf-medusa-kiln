/** Key the backend fills with the titles of lines it took out (apps/backend/src/lib/cart/unavailable.ts) */
export const REMOVED_ITEMS_KEY = "kiln_removed_items"

/** Titles of lines taken out of the cart because their product is no longer for sale */
export const removedItems = (cart: { metadata?: Record<string, unknown> | null } | null | undefined): string[] => {
  const v = cart?.metadata?.[REMOVED_ITEMS_KEY]
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x) : []
}

/** Key the checkout link fills when it could not do everything it was asked (app/[countryCode]/(main)/checkout-link) */
export const LINK_NOTICE_KEY = "kiln_checkout_link_notice"

/** Products the checkout link could not add (a title, or the id when the product is unknown) and a refused coupon */
export type LinkNotice = { items: string[]; coupon: string | null }

export const linkNotice = (cart: { metadata?: Record<string, unknown> | null } | null | undefined): LinkNotice | null => {
  const v = cart?.metadata?.[LINK_NOTICE_KEY] as Partial<LinkNotice> | null | undefined
  if (!v || typeof v !== "object") return null
  const items = Array.isArray(v.items) ? v.items.filter((x): x is string => typeof x === "string" && !!x) : []
  const coupon = typeof v.coupon === "string" && v.coupon ? v.coupon : null
  return items.length || coupon ? { items, coupon } : null
}
