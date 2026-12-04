import config from "@theme"
import { tx } from "@lib/i18n/localized"
import { DEFAULT_MARKET, getMarket } from "@lib/util/market"
import type { MetadataRoute } from "next"

/** GET /manifest.webmanifest: name and description from `brand`, icons and colours from `brand.icons` (theme.config.ts) */
export default function manifest(): MetadataRoute.Manifest {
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
    icons: icons.manifest,
  }
}
