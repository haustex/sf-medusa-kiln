import { marketPath } from "@lib/util/market"

/**
 * Address of a page's Markdown twin: the page URL with `.md`, `/index.md` for a market's home page
 * (`/index.md`, `/us/index.md`). `path` is market-less ("/store", "/blog/teak-care", "" for the home page).
 * Isomorphic: the pages put it in `<link rel="alternate" type="text/markdown">`.
 */
export const markdownPath = (countryCode: string, path = "") => marketPath(countryCode, !path || path === "/" ? "/index.md" : `${path}.md`)

export const markdownUrl = (origin: string, countryCode: string, path = "") => `${origin}${markdownPath(countryCode, path)}`

/** For the Metadata API: `alternates: { types: markdownAlternate(origin, countryCode, path) }` */
export const markdownAlternate = (origin: string, countryCode: string, path = "") => ({ "text/markdown": markdownUrl(origin, countryCode, path) })
