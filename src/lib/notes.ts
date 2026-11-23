/**
 * theme.config.ts `product.notes`: the short promises under the add-to-cart button, one line icon each
 * (lucide, drawn server-side by ds/icons `Icon`). An item is either a text (check icon) or `{ icon, text }`.
 * The text may hold Markdown links, `[label](href)`: a market-relative path ("/custom") gets the market prefix,
 * an absolute URL opens in a new tab. `metadata`: the row shows only on products whose metadata key is true (or
 * "true"), e.g. `{ icon: "hand", text: "Handmade", metadata: "handmade" }`. Rendered by modules/products/pdp/product-notes.tsx.
 */
type Localized = string | Record<string, string>

export const NOTE_ICONS = ["check", "truck", "package", "hand", "ruler", "undo", "shield", "leaf", "trees", "gift", "clock", "sparkles", "badge", "hammer"] as const
export type NoteIcon = (typeof NOTE_ICONS)[number]

export type ProductNote = Localized | { icon?: NoteIcon; text: Localized; /** Only on products whose metadata[key] is true / "true" */ metadata?: string }

export const noteOf = (n: ProductNote): { icon: NoteIcon; text: Localized; metadata?: string } =>
  typeof n === "object" && "text" in n && (typeof n.text === "string" || typeof n.text === "object")
    ? { icon: (n.icon as NoteIcon | undefined) ?? "check", text: n.text as Localized, metadata: typeof n.metadata === "string" && n.metadata ? n.metadata : undefined }
    : { icon: "check", text: n as Localized }

/** A note with `metadata` applies only when the product's flag is set */
export const noteApplies = (n: { metadata?: string }, productMetadata: Record<string, unknown> | null | undefined) =>
  !n.metadata || productMetadata?.[n.metadata] === true || productMetadata?.[n.metadata] === "true"
