import config from "@theme"

import { MARKETS } from "@lib/util/market"

/**
 * Whether this visitor should see the market banner (theme.config.ts `markets.suggest` with a `countryHeader`):
 * true when the header names the country of the market the banner points to. Asked by the banner itself
 * (modules/layout/components/market-banner.tsx) after the page has loaded, so the pages stay static and cacheable
 * and nobody is ever redirected: it only decides whether the suggestion is shown. Without a `countryHeader` the
 * banner does not ask and shows for everyone.
 */
export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "private, no-store", "Cloudflare-CDN-Cache-Control": "no-store" }

export async function GET(req: Request) {
  const suggest = config.markets.suggest
  const header = suggest?.countryHeader
  if (!suggest || !header) return Response.json({ show: !!suggest }, { headers: NO_STORE })
  const country = req.headers.get(header)?.trim().toLowerCase() ?? ""
  const target = MARKETS[suggest.to.toLowerCase()]?.countryCode
  return Response.json({ show: !!country && country === target }, { headers: NO_STORE })
}
