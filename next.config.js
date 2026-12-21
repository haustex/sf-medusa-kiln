const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/** Hosts that next/image may load from: the Medusa backend and, when set, the media origin (R2/S3 custom domain). */
const hostOf = (url) => {
  try {
    return url ? new URL(url).hostname : null
  } catch {
    return null
  }
}
const IMAGE_HOSTS = [...new Set([hostOf(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL), hostOf(process.env.MEDUSA_BACKEND_URL_INTERNAL), hostOf(process.env.NEXT_PUBLIC_MEDIA_URL), "localhost", "127.0.0.1"].filter(Boolean))]
/**
 * next/image refuses upstream images on loopback / private addresses (SSRF guard) unless told otherwise. A dev
 * backend on localhost or a LAN address is the normal case here, so allow it exactly then; a public backend host
 * keeps the guard.
 */
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]$|0\.0\.0\.0$)/
const IMAGES_ON_PRIVATE_HOST = [process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL, process.env.MEDUSA_BACKEND_URL_INTERNAL, process.env.NEXT_PUBLIC_MEDIA_URL].some((u) => PRIVATE_HOST.test(hostOf(u) || ""))

/**
 * @type {import('next').NextConfig}
 */
/**
 * Static (ISR) pages: when the site sits behind Cloudflare, the edge keeps the HTML for an hour (the origin stays
 * at s-maxage=60 for browsers/other caches) and tags it, so a deploy or a product change purges exactly these
 * pages (src/app/api/revalidate). Harmless on any other CDN. Only routes that are force-static belong here.
 */
const WORKSPACE_ROOT = process.env.NEXT_WORKSPACE_ROOT ? require("path").resolve(__dirname, process.env.NEXT_WORKSPACE_ROOT) : __dirname

const EDGE_TTL = "max-age=3600, stale-while-revalidate=86400"
const NOT_MARKDOWN = [{ type: "header", key: "accept", value: ".*text/markdown.*" }]

/**
 * Markdown twins (src/lib/markdown): `{page}.md`, or the page URL with `Accept: text/markdown`.
 * ROUTES_WITHOUT_TWIN = the fixed first segments under app/[countryCode] (cart, search, account …) that are not also
 * an information page in content/pages: a request for one of them that prefers Markdown still gets the HTML page,
 * never the information-page route's 404.
 */
const WANTS_MARKDOWN = NOT_MARKDOWN
const ROUTES_WITHOUT_TWIN = (() => {
  const fs = require("fs")
  const path = require("path")
  const dirs = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  try {
    const root = path.join(__dirname, "src/app/[countryCode]")
    const routes = [...new Set(dirs(root).flatMap((d) => (d.startsWith("(") ? dirs(path.join(root, d)) : [d])).filter((d) => /^[a-z0-9-]+$/.test(d)))]
    // a shop's own route for an information page (app/…/contact next to content/pages/en/contact.md) keeps its twin
    const content = path.join(__dirname, "content/pages")
    const pages = new Set(fs.existsSync(content) ? dirs(content).flatMap((lang) => fs.readdirSync(path.join(content, lang)).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3))) : [])
    return routes.filter((r) => !pages.has(r))
  } catch {
    return ["account", "blog", "cart", "categories", "checkout", "checkout-link", "collections", "design", "links", "makers", "markdown", "order", "products", "review", "search", "store", "track", "transfer", "verify-account", "wishlist"]
  }
})()
/** A single path segment that is not one of the fixed routes: an information page (content/pages) or nothing */
const PAGE_SEGMENT = `((?!(?:${ROUTES_WITHOUT_TWIN.join("|")})(?:/|$))[^/.]+)`
/** Pages with a twin, market-less; `md` is the twin's address ("" = the home page) */
const TWIN_PAGES = [
  { source: "", md: "/index.md" },
  { source: "/store", md: "/store.md" },
  { source: "/makers", md: "/makers.md" },
  { source: "/makers/:handle([^/.]+)", md: "/makers/:handle.md" },
  { source: "/collections/:handle([^/.]+)", md: "/collections/:handle.md" },
  { source: "/categories/:handle([^/.]+)", md: "/categories/:handle.md" },
  { source: "/blog", md: "/blog.md" },
  { source: "/blog/:slug([^/.]+)", md: "/blog/:slug.md" },
  { source: "/products/:handle([^/.]+)", md: "/products/:handle.md" },
  { source: `/:page${PAGE_SEGMENT}`, md: "/:page.md" },
]
/**
 * An HTTP `Link` header (RFC 8288) on every page that has a twin: the sitemap, llms.txt once the site is live, and
 * the page's own Markdown address. Agents that never parse the HTML read these. (No `Vary: Accept` here: Next sets
 * the pages' Vary itself and drops one from this list; the Markdown responses carry it.)
 */
function twinHeaders() {
  const site = ['</sitemap.xml>; rel="sitemap"', ...(process.env.SITE_LIVE === "true" ? ['</llms.txt>; rel="describedby"; type="text/plain"'] : [])]
  const rule = (source, md) => ({ source, headers: [{ key: "Link", value: [...site, `<${md}>; rel="alternate"; type="text/markdown"`].join(", ") }] })
  // The last matching rule wins. The information-page pattern also matches a market's home ("/id"), so the home
  // rules come last. A page of the default market is matched by its internal address too (proxy.ts adds the
  // prefix), so that address gets the twin without the prefix, after the rule for any market.
  const pages = [...TWIN_PAGES.slice(1), TWIN_PAGES[0]]
  return pages.flatMap((p) => [rule(p.source || "/", p.md), rule(`/:market([a-z]{2})${p.source}`, `/:market${p.md}`), rule(`/${DEFAULT_MARKET}${p.source}`, p.md)])
}
/** `.md` addresses and `Accept: text/markdown` to the routes that render the twins */
function twinRewrites() {
  const route = (path) => (path.startsWith("/products/") ? `${path}/markdown` : `/markdown${path}`)
  const listed = [
    { source: "/store", to: "/store" },
    { source: "/makers", to: "/makers" },
    { source: "/makers/:handle([^/.]+)", to: "/makers/:handle" },
    { source: "/collections/:handle([^/.]+)", to: "/collections/:handle" },
    { source: "/blog", to: "/blog" },
    { source: "/blog/:slug([^/.]+)", to: "/blog/:slug" },
    { source: "/products/:handle([^/.]+)", to: "/products/:handle" },
  ]
  const market = "/:countryCode([a-z]{2})"
  return [
    // {page}.md, without a market (the default one) and with
    { source: "/index.md", destination: `/${DEFAULT_MARKET}/markdown` },
    { source: `${market}/index.md`, destination: "/:countryCode/markdown" },
    ...listed.flatMap((r) => [
      { source: `${r.source}.md`, destination: `/${DEFAULT_MARKET}${route(r.to)}` },
      { source: `${market}${r.source}.md`, destination: `/:countryCode${route(r.to)}` },
    ]),
    // categories may be nested (/categories/kitchen/bowls.md)
    { source: "/categories/:path((?:[^/.]+/)*[^/.]+).md", destination: `/${DEFAULT_MARKET}/markdown/categories/:path` },
    { source: `${market}/categories/:path((?:[^/.]+/)*[^/.]+).md`, destination: "/:countryCode/markdown/categories/:path" },
    // information pages (content/pages): /shipping.md, /us/returns.md
    { source: "/:page((?!pricing\\.md$)[a-z0-9-]+).md", destination: `/${DEFAULT_MARKET}/:page/markdown` },
    { source: `${market}/:page([a-z0-9-]+).md`, destination: "/:countryCode/:page/markdown" },
    // the page URL with Accept: text/markdown (proxy.ts has already added the default market's prefix)
    { source: market, has: WANTS_MARKDOWN, destination: "/:countryCode/markdown" },
    ...listed.map((r) => ({ source: `${market}${r.source}`, has: WANTS_MARKDOWN, destination: `/:countryCode${route(r.to)}` })),
    { source: `${market}/categories/:path*`, has: WANTS_MARKDOWN, destination: "/:countryCode/markdown/categories/:path*" },
    { source: `${market}/:page${PAGE_SEGMENT}`, has: WANTS_MARKDOWN, destination: "/:countryCode/:page/markdown" },
  ]
}
function edgeCacheHeaders() {
  const rule = (source, tags, missing) => ({
    source,
    ...(missing ? { missing } : {}),
    headers: [
      { key: "Cloudflare-CDN-Cache-Control", value: EDGE_TTL },
      { key: "Cache-Tag", value: tags },
    ],
  })
  const info = "(shipping|returns|contact|privacy|terms)"
  return [
    // "" = the default market without prefix, "/:market" = any two-letter market prefix (theme.config.ts markets)
    ...["", "/:market([a-z]{2})"].flatMap((m) => [
      rule(m || "/", "html,home", NOT_MARKDOWN),
      rule(`${m}/products/:handle([^/.]+)`, "html,pdp,product-:handle", NOT_MARKDOWN),
      rule(`${m}/:page${info}`, "html,info", NOT_MARKDOWN),
    ]),
    // Blog (api/revalidate purges these tags when an article is published or changed)
    ...["", "/:market([a-z]{2})"].flatMap((m) => [
      rule(`${m}/blog`, "html,blog,blog-list", NOT_MARKDOWN),
      rule(`${m}/blog/page/:n(\\d+)`, "html,blog,blog-list"),
      rule(`${m}/blog/kategori/:slug([^/.]+)`, "html,blog,blog-list,blog-cat-:slug"),
      rule(`${m}/blog/kategori/:slug([^/.]+)/page/:n(\\d+)`, "html,blog,blog-list,blog-cat-:slug"),
      rule(`${m}/blog/:slug([^/.]+)`, "html,blog,blog-post-:slug", NOT_MARKDOWN),
    ]),
    // Link-in-bio pages (medusa-link-in-bio; api/revalidate purges "links" on every change)
    ...["", "/:market([a-z]{2})"].flatMap((m) => [rule(`${m}${LINKS_PATH}`, "html,links"), rule(`${m}${LINKS_PATH}/:handle([^/.]+)`, "html,links")]),
    // Not pages, but they list the articles: tagged so the same purge reaches them (no edge TTL of their own here)
    { source: "/sitemap.xml", headers: [{ key: "Cache-Tag", value: "sitemap" }] },
    { source: "/:file(llms.txt|llms-full.txt|pricing.md)", headers: [{ key: "Cache-Tag", value: "llms" }] },
    { source: "/:section(store|blog)/llms.txt", headers: [{ key: "Cache-Tag", value: "llms" }] },
  ]
}

/** Same value as theme.config.ts linkInBio.path, with a leading slash (next.config.js cannot import the TypeScript config). */
const LINKS_PATH = "/links"
/** Same value as theme.config.ts markets.default (next.config.js cannot import the TypeScript config). */
const DEFAULT_MARKET = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

const nextConfig = {
  agentRules: false,
  reactStrictMode: true,
  output: "standalone",
  // Kiln as one package of a monorepo (lockfile above it): NEXT_WORKSPACE_ROOT=../.. points file tracing and
  // Turbopack's root at the workspace, so hoisted dependencies resolve; unset, the theme folder is the root
  outputFileTracingRoot: WORKSPACE_ROOT,
  turbopack: { root: WORKSPACE_ROOT },
  experimental: {
    // Root layout lives under app/[countryCode]; see app/global-not-found.tsx
    globalNotFound: true,
    // Off: the client would learn "/us" = /[countryCode] and then predict that "/shipping", "/blog", … are the
    // home page of a market called "shipping" (those URLs only reach /id/… through the rewrite in proxy.ts),
    // prefetch a segment that does not exist and log a 404 in the console.
    optimisticRouting: false,
  },
  async headers() {
    // Pre-launch: noindex everything until SITE_LIVE=true (src/lib/util/site-live.ts).
    const preLaunch =
      process.env.SITE_LIVE === "true"
        ? []
        : [
            {
              source: "/:path*",
              headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
            },
          ]
    return [
      ...preLaunch,
      ...twinHeaders(),
      ...edgeCacheHeaders(),
      // Per-visitor pages of medusa-reviews-wishlist: the wishlist (cookie-bound) and the magic-link review pages
      // (the address holds the token): never cached at the edge or in the browser, never indexed
      ...["/wishlist", "/:market([a-z]{2})/wishlist", "/review/:path*", "/:market([a-z]{2})/review/:path*"].map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Cloudflare-CDN-Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      })),
      // Secret article previews (Admin "Pratinjau"): never cached, never indexed, and the address (it holds the
      // token) is not sent along when a link on the page is followed
      ...["/blog/pratinjau/:token", "/:market([a-z]{2})/blog/pratinjau/:token"].map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      })),
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        // The default market has no prefix (proxy.ts rewrites to /<default>/… only for pages)
        { source: "/blog/feed.xml", destination: `/${DEFAULT_MARKET}/blog/feed.xml` },
        // llms.txt of one part of the site (src/app/llms.txt/[section])
        { source: "/:section(store|blog)/llms.txt", destination: "/llms.txt/:section" },
        ...twinRewrites(),
      ],
      // Nothing matched and the client asked for Markdown: the 404 as Markdown (the twins' route has no such page)
      fallback: [{ source: "/:path*", has: WANTS_MARKDOWN, destination: `/${DEFAULT_MARKET}/markdown/not-found` }],
    }
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // next/image: AVIF / WebP in responsive widths through /_next/image (sharp), 30-day cache, hosts from the env
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    ...(IMAGES_ON_PRIVATE_HOST ? { dangerouslyAllowLocalIP: true } : {}),
    remotePatterns: IMAGE_HOSTS.flatMap((hostname) => [
      { protocol: "https", hostname },
      { protocol: "http", hostname },
    ]),
  },
}

module.exports = nextConfig
