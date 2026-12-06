import config from "@theme"

/**
 * Categories the shop lists in its navigation (header row, footer "Shop", home cards, listing filters, llms.txt):
 * everything but `brand.hideCategories` (handles). A hidden category's own page stays reachable by its address.
 */
export function shownCategories<T extends { handle?: string | null }>(categories: T[]): T[] {
  const hidden = config.brand.hideCategories
  if (!hidden.length) return categories
  return categories.filter((c) => !c.handle || !hidden.includes(c.handle))
}

/**
 * A category's id plus those of all its descendants, from a flat list with `parent_category_id`. The Store API
 * matches `category_id` exactly, so a parent whose products all sit in its children would list nothing.
 */
export function withDescendants(categories: { id: string; parent_category_id?: string | null }[], id: string): string[] {
  const ids = [id]
  for (let i = 0; i < ids.length; i++) {
    for (const c of categories) if (c.parent_category_id === ids[i] && !ids.includes(c.id)) ids.push(c.id)
  }
  return ids
}
