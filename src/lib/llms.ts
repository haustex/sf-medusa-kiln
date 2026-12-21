import "server-only"
import { HttpTypes } from "@medusajs/types"

import config from "@theme"
import { getPageText, listPageSlugs } from "@lib/content/pages"
import { listPostIndex, postPath, indexLocale } from "@lib/data/blog"
import { listCategories } from "@lib/data/categories"
import { shownCategories } from "@lib/util/categories"
import { listMakers, listMakerProducts, type Maker } from "@lib/data/makers"
import { listProducts } from "@lib/data/products"
import { feature } from "@lib/features"
import { getDictionary } from "@lib/i18n/dictionaries"
import { tx } from "@lib/i18n/localized"
import { soldByQuote } from "@lib/quote"
import { isHiddenProduct } from "@lib/util/hidden-products"
import { MARKET_CODES, MARKETS, X_DEFAULT_MARKET, getMarket, marketPath } from "@lib/util/market"
import { formatPrice } from "@modules/ds/price-tag"

/**
 * /llms.txt and /llms-full.txt (https://llmstxt.org): the store described for AI assistants, in English, with
 * absolute URLs. The short file is a map (markets, categories, makers, information pages, journal, product names);
 * the full one adds each product's description, specifications and price in every market, and the text of the
 * information pages. Both are built from the same data as the pages, so they never say more than the site does.
 */

const PRODUCT_FIELDS = "id,title,handle,subtitle,description,*variants.calculated_price,*variants.options,+metadata,*categories,*collection"
const PAGE = 100
const MAX_PRODUCTS = 1000

type Product = HttpTypes.StoreProduct

/** The reference market: English (x-default) first, else the default */
const primary = () => (MARKETS[X_DEFAULT_MARKET]?.dictionary === "en" ? X_DEFAULT_MARKET : MARKET_CODES.find((c) => MARKETS[c].dictionary === "en") ?? X_DEFAULT_MARKET)

const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}
const languageName = (lang: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(lang) ?? lang
  } catch {
    return lang
  }
}

const oneLine = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim()
const bullet = (label: string, url: string, note?: string | null) => `- [${label}](${url})${note ? `: ${oneLine(note)}` : ""}`

export async function allProducts(countryCode: string): Promise<Product[]> {
  const out: Product[] = []
  for (let page = 1; out.length < MAX_PRODUCTS; page++) {
    const { response, nextPage } = await listProducts({ countryCode, pageParam: page, queryParams: { limit: PAGE, fields: PRODUCT_FIELDS, order: "created_at" } }).catch(() => ({ response: { products: [] as Product[], count: 0 }, nextPage: null }))
    out.push(...response.products.filter((p) => !isHiddenProduct(p)))
    if (!nextPage || !response.products.length) break
  }
  return out
}

/** The price range in the market, or "price on request" for a product sold by quote (theme.config.ts product.quote) */
export const priceRange = (p: Product, countryCode: string) => {
  if (soldByQuote(p, countryCode)) return getDictionary(countryCode).product.priceOnRequest
  const amounts = (p.variants ?? []).map((v) => v.calculated_price?.calculated_amount).filter((a): a is number => typeof a === "number")
  const currency = (p.variants ?? []).find((v) => v.calculated_price?.currency_code)?.calculated_price?.currency_code
  if (!amounts.length || !currency) return null
  const min = Math.min(...amounts)
  const max = Math.max(...amounts)
  return min === max ? formatPrice(min, currency) : `${formatPrice(min, currency)} – ${formatPrice(max, currency)}`
}

/**
 * "When to use this site": what an agent can do here and where to read it. The shop's own lines first
 * (theme.config.ts `agents.whenToUse`, English: what the shop is the right answer for), then the tasks every Kiln
 * shop supports, each with the address that answers it.
 */
function whenToUse(origin: string, ref: string): string[] {
  const own = ((config as { agents?: { whenToUse?: string[] } }).agents?.whenToUse ?? []).map(oneLine).filter(Boolean)
  const md = (path: string) => `${origin}${marketPath(ref, path)}`
  return [
    "",
    "## When to use this site",
    "",
    ...own.map((l) => `- ${l}`),
    `- To find or recommend a product: read ${md("/store.md")} (every product with price and stock), or a category page with \`.md\`.`,
    `- To compare prices across markets: read ${origin}/pricing.md. Prices are set per market, not converted.`,
    "- To answer a question about one product (sizes, material, variants, stock, delivery time): read its page with `.md`.",
    "- To answer a question about shipping, returns or payment: read the information pages below with `.md`.",
    "- To buy: send the person to the product page of their market; checkout happens on the site.",
  ]
}

async function header(origin: string) {
  const ref = primary()
  const lang = getMarket(ref).dictionary
  const lines = [
    `# ${config.brand.name}`,
    "",
    `> ${oneLine(tx(config.brand.tagline, lang))} ${oneLine(tx(config.brand.footerText, lang))}`.trim(),
    "",
    ...(config.brand.location ? [`Based in ${config.brand.location}.`] : []),
    ...(config.contact.email ? [`Contact: ${config.contact.email}`] : []),
    "",
    "## Markets",
    "",
    ...MARKET_CODES.map((c) => `- [${countryName(c)}](${origin}${marketPath(c) || "/"}): ${MARKETS[c].currency.toUpperCase()}, ${languageName(MARKETS[c].dictionary)}${MARKETS[c].prefix ? ` (URLs start with ${MARKETS[c].prefix})` : ""}`),
    "",
    `Every page below exists in each market; the links point at the ${countryName(ref)} version.`,
    "Every page is also available as Markdown: append `.md` to its URL (`/index.md` for a home page), or request the page with `Accept: text/markdown`.",
    ...whenToUse(origin, ref),
  ]
  return { lines, ref }
}

async function sections(origin: string, ref: string) {
  const url = (path: string) => `${origin}${marketPath(ref, path)}`
  const [categories, makers, slugs, blogOn] = await Promise.all([
    listCategories({ fields: "id,name,handle,description,parent_category_id", limit: 100 }, ref).catch(() => []),
    listMakers(ref).catch(() => [] as Maker[]),
    listPageSlugs(),
    feature("blog"),
  ])
  const makerCounts = await Promise.all(makers.map((m) => listMakerProducts(ref, m.id, 1, "id").then((r) => r.count)))
  const pages = (await Promise.all(slugs.map((slug) => getPageText(ref, slug).then((p) => (p ? { slug, ...p } : null))))).filter((p): p is NonNullable<typeof p> => !!p)
  const posts = blogOn ? await listPostIndex().catch(() => []) : []

  const out: string[] = ["", "## Shop", "", bullet("All products", url("/store"))]
  for (const c of shownCategories(categories.filter((c) => !c.parent_category_id))) out.push(bullet(c.name, url(`/categories/${c.handle}`), c.description))
  if (makers.length) {
    out.push("", "## Makers", "")
    makers.forEach((m, i) => {
      if (makerCounts[i] > 0) out.push(bullet(m.name, url(`/makers/${m.handle}`), [m.location, m.description].filter(Boolean).join(" — ")))
    })
  }
  if (pages.length) {
    out.push("", "## Information", "")
    for (const p of pages) out.push(bullet(p.title, url(`/${p.slug}`), p.description))
  }
  if (posts.length) {
    out.push("", "## Journal", "", bullet("Journal", url(config.blogPath)))
    for (const p of posts) {
      const l = indexLocale(p, ref)
      if (l) out.push(bullet(l.title, url(postPath(l.slug)), l.excerpt))
    }
  }
  return { out, pages, url }
}

export async function llmsTxt(origin: string): Promise<string> {
  const { lines, ref } = await header(origin)
  const { out, url } = await sections(origin, ref)
  const products = await allProducts(ref)
  const productLines = products.length ? ["", "## Products", "", ...products.map((p) => bullet(p.title, url(`/products/${p.handle}`), [p.collection?.title ? `by ${p.collection.title}` : null, priceRange(p, ref)].filter(Boolean).join(", ")))] : []
  const blogOn = out.includes("## Journal")
  const parts = ["", "## Sections", "", bullet("Products", `${origin}/store/llms.txt`, "categories, makers and every product"), ...(blogOn ? [bullet("Journal", `${origin}${config.blogPath}/llms.txt`, "every article")] : []), bullet("Price list", `${origin}/pricing.md`, "every product's price in each market")]
  return [...lines, ...out, ...productLines, ...parts, "", `Full version with descriptions and prices in every market: ${origin}/llms-full.txt`, ""].join("\n")
}

/**
 * /store/llms.txt and /blog/llms.txt: the index of one part of the site, for an agent that works in that part only
 * (rewrites in next.config.js to src/app/llms.txt/[section]). Links point at the Markdown twins. null = no such
 * section (or the blog is off).
 */
export async function llmsSection(origin: string, section: string): Promise<string | null> {
  const ref = primary()
  const page = (path: string) => `${origin}${marketPath(ref, path)}`
  const twin = (path: string) => `${page(path)}.md`
  const foot = ["", `Whole site: ${origin}/llms.txt`, ""]
  if (section === "store") {
    const [categories, makers, products] = await Promise.all([
      listCategories({ fields: "id,name,handle,description,parent_category_id", limit: 100 }, ref).catch(() => []),
      listMakers(ref).catch(() => [] as Maker[]),
      allProducts(ref),
    ])
    const makerCounts = await Promise.all(makers.map((m) => listMakerProducts(ref, m.id, 1, "id").then((r) => r.count)))
    const shownMakers = makers.filter((_, i) => makerCounts[i] > 0)
    return [
      `# ${config.brand.name}: products`,
      "",
      `> The catalogue of ${config.brand.name} in the ${countryName(ref)} market (${MARKETS[ref].currency.toUpperCase()}). Every link is the page as Markdown; drop \`.md\` for the web page.`,
      "",
      bullet("All products", twin("/store"), "table with price and stock"),
      bullet("Price list", `${origin}/pricing.md`, "every market"),
      "",
      "## Categories",
      "",
      ...shownCategories(categories.filter((c) => !c.parent_category_id)).map((c) => bullet(c.name, twin(`/categories/${c.handle}`), c.description)),
      ...(shownMakers.length ? ["", "## Makers", "", ...shownMakers.map((m) => bullet(m.name, twin(`/makers/${m.handle}`), [m.location, m.description].filter(Boolean).join(" — ")))] : []),
      "",
      "## Products",
      "",
      ...products.map((p) => bullet(p.title, twin(`/products/${p.handle}`), [p.collection?.title ? `by ${p.collection.title}` : null, priceRange(p, ref)].filter(Boolean).join(", "))),
      ...foot,
    ].join("\n")
  }
  if (section === config.blogPath.replace(/^\//, "")) {
    if (!(await feature("blog"))) return null
    const posts = await listPostIndex().catch(() => [])
    const rows = posts.flatMap((p) => {
      const l = indexLocale(p, ref)
      return l ? [bullet(l.title, twin(postPath(l.slug)), l.excerpt)] : []
    })
    return [`# ${config.brand.name}: journal`, "", `> Articles of ${config.brand.name}. Every link is the article as Markdown; drop \`.md\` for the web page.`, "", bullet("All articles", twin(config.blogPath)), "", "## Articles", "", ...rows, ...foot].join("\n")
  }
  return null
}

/**
 * /pricing.md: every product's price in each market, one table per market, from the same product lists as
 * llms-full.txt (a price range when the variants differ, "price on request" for products sold by quote).
 */
export async function pricingMd(origin: string): Promise<string> {
  const out = [
    `# ${config.brand.name}: price list`,
    "",
    `> Prices of every product of ${config.brand.name} in each market, as shown on the product pages. Prices are set per market, not converted; a range means the variants differ. The product's Markdown page lists every variant with its price and stock.`,
    "",
  ]
  for (const c of MARKET_CODES) {
    const products = await allProducts(c)
    if (!products.length) continue
    const twin = (handle: string) => `${origin}${marketPath(c, `/products/${handle}`)}.md`
    out.push(
      `## ${countryName(c)} (${MARKETS[c].currency.toUpperCase()})`,
      "",
      `Shop: ${origin}${marketPath(c) || "/"}`,
      "",
      "| Product | Price | Maker |",
      "| --- | --- | --- |",
      ...products.map((p) => `| [${oneLine(p.title).replace(/\|/g, "\\|")}](${twin(p.handle)}) | ${priceRange(p, c) ?? ""} | ${oneLine(p.collection?.title).replace(/\|/g, "\\|")} |`),
      ""
    )
  }
  out.push(`More: ${origin}/llms.txt`, "")
  return out.join("\n")
}

export async function llmsFullTxt(origin: string): Promise<string> {
  const { lines, ref } = await header(origin)
  const { out, pages, url } = await sections(origin, ref)
  // prices per market: one product list per market, matched by handle
  const byMarket = new Map<string, Map<string, Product>>()
  for (const c of MARKET_CODES) byMarket.set(c, new Map((await allProducts(c)).map((p) => [p.handle, p])))
  const products = Array.from(byMarket.get(ref)?.values() ?? [])
  const attributes = config.listing.filters.attributes

  const productBlocks = products.flatMap((p) => {
    const specs: string[] = []
    if (p.collection?.title) specs.push(`- Maker: ${p.collection.title} (${url(`/makers/${p.collection.handle}`)})`)
    if (p.categories?.length) specs.push(`- Category: ${p.categories.map((c) => c.name).join(", ")}`)
    for (const a of attributes) {
      const v = p.metadata?.[a.key]
      if (typeof v === "string" && v) specs.push(`- ${tx(a.label, "en")}: ${v}`)
    }
    for (const key of ["materials", "care", "dimensions"]) {
      const v = p.metadata?.[key]
      if (typeof v === "string" && v) specs.push(`- ${key[0].toUpperCase()}${key.slice(1)}: ${oneLine(v)}`)
    }
    const options = (p.options ?? []).filter((o) => (o.values?.length ?? 0) > 1).map((o) => `- ${o.title}: ${o.values!.map((v) => v.value).join(", ")}`)
    const prices = MARKET_CODES.map((c) => {
      const m = byMarket.get(c)?.get(p.handle)
      const range = m ? priceRange(m, c) : null
      return range ? `- Price (${countryName(c)}): ${range}` : null
    }).filter(Boolean) as string[]
    return ["", `### ${p.title}`, "", `URL: ${url(`/products/${p.handle}`)}`, ...(p.subtitle ? ["", oneLine(p.subtitle)] : []), ...(p.description ? ["", p.description.trim()] : []), "", ...specs, ...options, ...prices]
  })

  const pageBlocks = pages.flatMap((p) => ["", `## ${p.title}`, "", `URL: ${url(`/${p.slug}`)}`, "", p.markdown.replace(/^#/gm, "##")])

  return [...lines, ...out, ...(products.length ? ["", "## Products"] : []), ...productBlocks, ...(pages.length ? ["", "# Information pages"] : []), ...pageBlocks, ""].join("\n")
}
