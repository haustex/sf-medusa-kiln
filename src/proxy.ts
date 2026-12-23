import { NextRequest, NextResponse } from "next/server"
import theme from "@theme"
import { ALWAYS_PREFIX, DEFAULT_MARKET, MARKETS, isMarketCode, isPassthrough } from "@lib/util/market"
import { linksRedirect, linksRewrite } from "@lib/links-path"
import { redirectFor } from "@lib/util/redirects"
import { trackingRoute } from "@lib/util/tracking-path"

/**
 * Market routing (theme.config.ts `markets.routing`; no geo-IP redirects):
 *
 * default-no-prefix  `/us/...` (default market) -> 308 without the prefix; `/id/...` served as is;
 *                    anything else -> internal rewrite to `/us/...`.
 * always-prefix      `/...` without a market -> 308 to `/us/...`; every market keeps its prefix.
 *
 * The resolved locale is forwarded in `x-kiln-locale` so Medusa returns translated content (lib/util/get-locale-header).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  // Files (/favicon.ico, /images/x.png) pass through. A dot inside a per-visitor address does not make it a file: the
  // unsubscribe id of a review-request e-mail is `revreq_….<signature>`.
  if (pathname.includes(".") && !isPerVisitor(pathname)) {
    return NextResponse.next()
  }
  // theme.config.ts `markets.passthrough`: root-level endpoints outside the markets (/ucp, /buy, …)
  if (isPassthrough(pathname)) {
    return NextResponse.next()
  }

  const first = pathname.split("/")[1]?.toLowerCase() ?? ""
  const hasPrefix = first !== "" && isMarketCode(first)

  // Some setups run the proxy again on the internally rewritten URL (it already carries x-kiln-market): never
  // answer that second pass with the redirect below, or `/` would loop.
  if (hasPrefix && request.headers.get("x-kiln-market") === first) {
    return NextResponse.next()
  }

  if (!ALWAYS_PREFIX && first === DEFAULT_MARKET) {
    const rest = pathname.slice(DEFAULT_MARKET.length + 1) || "/"
    return NextResponse.redirect(new URL(`${rest}${search}`, request.url), 308)
  }
  if (ALWAYS_PREFIX && !hasPrefix) {
    return NextResponse.redirect(new URL(`/${DEFAULT_MARKET}${pathname === "/" ? "" : pathname}${search}`, request.url), 308)
  }

  const market = hasPrefix ? first : DEFAULT_MARKET
  // theme.config.ts `redirects`: old addresses, answered in the market they were asked in
  const marketless = hasPrefix ? pathname.slice(market.length + 1) || "/" : pathname
  const legacy = redirectFor(marketless)
  if (legacy) {
    const prefix = hasPrefix ? `/${market}` : ""
    return NextResponse.redirect(new URL(`${prefix}${legacy === "/" && prefix ? "" : legacy}${search}`, request.url), 308)
  }
  // theme.config.ts `linkInBio.path`: the link-in-bio pages under another segment than the /links they are built
  // under; the old /links addresses redirect to the new ones
  const linksOld = linksRedirect(marketless)
  if (linksOld) {
    const prefix = hasPrefix ? `/${market}` : ""
    return NextResponse.redirect(new URL(`${prefix}${linksOld}${search}`, request.url), 308)
  }
  const links = linksRewrite(marketless)
  // The tracking page: the language's public address (/lacak) is served by /track; /track itself redirects to it
  const tracking = trackingRoute(market, marketless)
  if (tracking && "redirect" in tracking) {
    const prefix = hasPrefix ? `/${market}` : ""
    return NextResponse.redirect(new URL(`${prefix}${tracking.redirect}${search}`, request.url), 308)
  }
  const internal = tracking && "rewrite" in tracking ? tracking.rewrite : (links ?? marketless)
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-kiln-locale", MARKETS[market].locale)
  requestHeaders.set("x-kiln-market", market)

  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  let response: NextResponse
  if (!hasPrefix || internal !== marketless) {
    // Built from nextUrl (not request.url), so Next serves the rewrite internally whatever host it listens on.
    const target = request.nextUrl.clone()
    target.pathname = `/${market}${internal === "/" ? "" : internal}`
    response = NextResponse.rewrite(target, {
      request: { headers: requestHeaders },
    })
  } else {
    response = NextResponse.next({ request: { headers: requestHeaders } })
  }

  // Per-visitor fetch cache id (cart, customer, checkout), only where those are read: a Set-Cookie on static
  // pages would stop CDNs from caching the HTML.
  if (!cacheIdCookie && needsCacheId(request, internal)) {
    response.cookies.set("_medusa_cache_id", cacheId, { maxAge: 60 * 60 * 24 })
  }

  // theme.config.ts `webmcp`: the Chrome origin trial token, on pages only (read at run time: renewing it needs no build)
  if (theme.webmcp.enabled && request.method === "GET") {
    const token = process.env.WEBMCP_ORIGIN_TRIAL_TOKEN?.trim()
    if (token) response.headers.set("Origin-Trial", token)
  }

  return response
}

const DYNAMIC_PREFIXES = ["/cart", "/checkout", "/checkout-link", "/account", "/order", "/track", "/verify-account", "/wishlist", "/review"]

/** A per-visitor page (cart, account, review link …), with or without the market prefix */
function isPerVisitor(path: string) {
  const first = path.split("/")[1]?.toLowerCase() ?? ""
  const marketless = isMarketCode(first) ? path.slice(first.length + 1) || "/" : path
  return DYNAMIC_PREFIXES.some((p) => marketless === p || marketless.startsWith(`${p}/`))
}

/** Server actions (POST) and the per-visitor pages; never the static catalogue/info pages */
function needsCacheId(request: NextRequest, path: string) {
  if (request.method !== "GET" && request.method !== "HEAD") return true
  return DYNAMIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)"],
}
