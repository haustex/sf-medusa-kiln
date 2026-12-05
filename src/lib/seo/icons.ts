import "server-only"
import config from "@theme"
import { tx } from "@lib/i18n/localized"
import { DEFAULT_MARKET, getMarket } from "@lib/util/market"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { Metadata, MetadataRoute } from "next"

const hash = (data: string | Uint8Array) => createHash("sha1").update(data).digest("hex").slice(0, 8)
const cache = new Map<string, string>()

/**
 * Cache busting for the icons of theme.config.ts `brand.icons`: "/brand/icon.png" → "/brand/icon.png?v=1a2b3c4d",
 * the hash of the file in /public. A replaced file gets a new address under the same name, so browsers and a CDN
 * drop the old picture; an unchanged file keeps its address. Addresses that are not a file in /public (a remote
 * URL, a route) are returned as they are.
 */
export function versioned(url: string): string {
  if (!url.startsWith("/") || url.includes("?")) return url
  let out = cache.get(url)
  if (out === undefined) {
    try {
      out = `${url}?v=${hash(new Uint8Array(fs.readFileSync(path.join(process.cwd(), "public", url))))}`
    } catch {
      out = url
    }
    cache.set(url, out)
  }
  return out
}

/** The web manifest (src/app/manifest.ts): name and description from `brand`, icons and colours from `brand.icons` */
export function siteManifest(): MetadataRoute.Manifest {
  const market = getMarket(DEFAULT_MARKET)
  const { icons } = config.brand
  return {
    id: "/",
    name: config.brand.name,
    short_name: config.brand.name,
    description: tx(config.brand.tagline, market.dictionary),
    lang: market.htmlLang,
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: icons.themeColor,
    background_color: icons.backgroundColor,
    icons: icons.manifest.map((i) => ({ ...i, src: versioned(i.src) })),
  }
}

/** `icons` and `manifest` of the Metadata API; the manifest link carries the hash of the manifest's own content */
export function iconMetadata(): Pick<Metadata, "icons" | "manifest"> {
  const { icons } = config.brand
  return {
    manifest: `/manifest.webmanifest?v=${hash(JSON.stringify(siteManifest()))}`,
    icons: { icon: icons.favicon.map((i) => ({ ...i, url: versioned(i.url) })), apple: [{ url: versioned(icons.apple), sizes: "180x180" }] },
  }
}
