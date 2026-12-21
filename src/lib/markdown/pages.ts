import "server-only"
import { HttpTypes } from "@medusajs/types"

import config from "@theme"
import { listPageSlugs, getPageText } from "@lib/content/pages"
import { authorName, blogLang, getPost, listJournalPicks, listPosts, postPath, type BlogArticle, type BlogCard } from "@lib/data/blog"
import { getCategoryByHandle, listCategories } from "@lib/data/categories"
import { getCollectionByHandle } from "@lib/data/collections"
import { getMaker, listMakerProducts, listMakers } from "@lib/data/makers"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { feature } from "@lib/features"
import { fill, getDictionary, type Dictionary } from "@lib/i18n/dictionaries"
import { tx } from "@lib/i18n/localized"
import { priceRange } from "@lib/llms"
import { htmlToMarkdown } from "@lib/markdown/html-to-markdown"
import { markdownUrl } from "@lib/markdown/url"
import { shownCategories, withDescendants } from "@lib/util/categories"
import { isHiddenProduct } from "@lib/util/hidden-products"
import { isVariantInStock } from "@lib/util/inventory"
import { getMarket, isMarketCode, marketUrl } from "@lib/util/market"
import { SITE_LIVE } from "@lib/util/site-live"
import { formatPostDate, readingTimeLabel } from "@modules/blog/format"
import { isBlogSlug } from "@modules/blog/paging"

/**
 * The Markdown twins of the catalogue and blog pages, for AI agents and crawlers: `/index.md`, `/store.md`,
 * `/categories/{handle}.md`, `/collections/{handle}.md`, `/makers.md`, `/makers/{handle}.md`, `/blog.md`,
 * `/blog/{slug}.md` (with the market prefix where the market has one), or the page URL with
 * `Accept: text/markdown`. Served by src/app/[countryCode]/(main)/markdown/[[...path]]/route.ts through the
 * rewrites in next.config.js. Product pages and information pages have their own routes (products/[handle]/markdown,
 * [page]/markdown).
 *
 * Same data and wording as the pages (the market's language and currency), never more than the site shows. Links
 * between twins point at the `.md` address, so an agent can keep reading Markdown; every twin names its web page.
 */

type Product = HttpTypes.StoreProduct
export type MarkdownPage = { body: string; canonical: string }
type Ctx = { origin: string; countryCode: string; t: Dictionary; lang: "id" | "en" }

const LISTING_FIELDS = "id,title,handle,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,+metadata,*collection"
/** Rows of a product table; the page says how many more the web page has */
const MAX_ROWS = 100
const MAX_POSTS = 50

const oneLine = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim()
const cell = (s: string) => oneLine(s).replace(/\|/g, "\\|")
const displayName = (type: "region" | "language", code: string, locale: string) => {
  try {
    return new Intl.DisplayNames([locale], { type }).of(type === "region" ? code.toUpperCase() : code) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

const ctxOf = (origin: string, countryCode: string): Ctx => ({ origin, countryCode, t: getDictionary(countryCode), lang: getMarket(countryCode).dictionary })
const page = (c: Ctx, path = "") => marketUrl(c.origin, c.countryCode, path)
const twin = (c: Ctx, path = "") => markdownUrl(c.origin, c.countryCode, path)

/** "- URL: …" and "- Market: Indonesia (IDR, Indonesian)", the first facts of every twin */
function facts(c: Ctx, path: string): string[] {
  const market = getMarket(c.countryCode)
  return [`- ${c.t.markdown.url}: ${page(c, path)}`, `- ${c.t.markdown.market}: ${displayName("region", c.countryCode, market.locale)} (${market.currency.toUpperCase()}, ${displayName("language", market.dictionary, market.locale)})`]
}

/** The shop's pages from the footer columns (theme.config.ts), as on the Markdown product page */
function footerLinks(c: Ctx): string[] {
  const links = config.brand.footerColumns.flatMap((col) => col.links).filter((l) => l.href.startsWith("/") && l.href !== "/track")
  return links.map((l) => `- [${tx(l.label, c.lang)}](${page(c, l.href)})`)
}

function productTable(c: Ctx, products: Product[], total: number): string[] {
  const m = c.t.markdown
  const shown = products.filter((p) => !isHiddenProduct(p)).slice(0, MAX_ROWS)
  if (!shown.length) return []
  const makers = shown.some((p) => p.collection?.title)
  const rows = shown.map((p) => {
    const cols = [`[${cell(p.title)}](${twin(c, `/products/${p.handle}`)})`, priceRange(p, c.countryCode) ?? "", (p.variants ?? []).some(isVariantInStock) ? c.t.product.inStock : c.t.product.soldOut]
    if (makers) cols.push(cell(p.collection?.title ?? ""))
    return `| ${cols.join(" | ")} |`
  })
  const head = [m.product, m.price, m.availability, ...(makers ? [m.maker] : [])]
  const more = total - shown.length
  return [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows, ...(more > 0 ? ["", fill(m.moreProducts, { n: more })] : [])]
}

const products = (countryCode: string, queryParams: Record<string, unknown>) =>
  listProducts({ countryCode, queryParams: { limit: MAX_ROWS, fields: LISTING_FIELDS, ...queryParams } as never })
    .then(({ response }) => response)
    .catch(() => ({ products: [] as Product[], count: 0 }))

/** A listing (all products, a category, a collection, a maker's products): title, description, facts, table */
function listing(c: Ctx, path: string, title: string, description: string | null | undefined, list: { products: Product[]; count: number }, extra: string[] = []): MarkdownPage {
  const m = c.t.markdown
  const out = [`# ${oneLine(title)}`, ""]
  if (oneLine(description)) out.push(oneLine(description), "")
  out.push(...facts(c, path), `- ${m.products}: ${list.count}`, "", ...extra)
  const table = productTable(c, list.products, list.count)
  if (table.length) out.push(`## ${m.products}`, "", ...table, "")
  out.push(`## ${m.links}`, "", `- [${m.page}](${page(c, path)})`, ...(path === "/store" ? [] : [`- [${m.allProducts}](${twin(c, "/store")})`]), ...footerLinks(c), "")
  return { body: out.join("\n"), canonical: page(c, path) }
}

async function home(c: Ctx): Promise<MarkdownPage> {
  const m = c.t.markdown
  const [featured, categories, posts, slugs, blogOn] = await Promise.all([
    products(c.countryCode, { limit: 8 }),
    listCategories({ fields: "id,name,handle,description,rank,parent_category_id", limit: 100 }, c.countryCode).catch(() => []),
    listJournalPicks(c.countryCode, 3),
    listPageSlugs(),
    feature("blog"),
  ])
  const top = shownCategories(categories.filter((cat) => !cat.parent_category_id)).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  const pages = (await Promise.all(slugs.map((slug) => getPageText(c.countryCode, slug).then((p) => (p ? { slug, ...p } : null))))).filter((p): p is NonNullable<typeof p> => !!p)

  const out = [`# ${config.brand.name}`, "", `> ${oneLine(tx(config.brand.tagline, c.lang))} ${oneLine(tx(config.brand.footerText, c.lang))}`.trim(), "", ...facts(c, "")]
  if (config.brand.location) out.push(`- ${m.location}: ${config.brand.location}`)
  if (config.contact.email) out.push(`- ${m.contact}: ${config.contact.email}`)
  out.push("")
  if (top.length) out.push(`## ${c.t.home.categoriesTitle}`, "", ...top.map((cat) => `- [${cat.name}](${twin(c, `/categories/${cat.handle}`)})${oneLine(cat.description) ? `: ${oneLine(cat.description)}` : ""}`), "")
  const table = productTable(c, featured.products, featured.products.length)
  if (table.length) out.push(`## ${c.t.home.featuredTitle}`, "", ...table, "", `[${m.allProducts}](${twin(c, "/store")}) (${fill(m.productCount, { n: featured.count })})`, "")
  if (blogOn && posts.length) out.push(`## ${c.t.home.journalTitle}`, "", ...posts.map((p) => postLine(c, p)), "", `[${c.t.blog.allArticles}](${twin(c, config.blogPath)})`, "")
  out.push(`## ${m.links}`, "", `- [${m.page}](${page(c)})`, `- [${m.allProducts}](${twin(c, "/store")})`, ...pages.map((p) => `- [${p.title}](${twin(c, `/${p.slug}`)})`))
  if (SITE_LIVE) out.push(`- [${m.priceList}](${c.origin}/pricing.md)`, `- [${m.siteMap}](${c.origin}/llms.txt)`)
  out.push("")
  return { body: out.join("\n"), canonical: page(c) }
}

async function store(c: Ctx): Promise<MarkdownPage> {
  const categories = await listCategories({ fields: "id,name,handle,parent_category_id", limit: 100 }, c.countryCode).catch(() => [])
  const top = shownCategories(categories.filter((cat) => !cat.parent_category_id))
  const extra = top.length ? [`## ${c.t.markdown.category}`, "", ...top.map((cat) => `- [${cat.name}](${twin(c, `/categories/${cat.handle}`)})`), ""] : []
  return listing(c, "/store", c.t.listing.allProducts, null, await products(c.countryCode, {}), extra)
}

async function category(c: Ctx, handles: string[]): Promise<MarkdownPage | null> {
  if (!handles.length || handles.some((h) => !/^[a-z0-9-]{1,128}$/.test(h))) return null
  const cat = await getCategoryByHandle(handles, c.countryCode).catch(() => null)
  if (!cat) return null
  const all = await listCategories({ fields: "id,parent_category_id", limit: 500 }, c.countryCode).catch(() => [])
  const children = shownCategories(cat.category_children ?? [])
  const extra = children.length ? [`## ${c.t.markdown.subcategories}`, "", ...children.map((ch) => `- [${ch.name}](${twin(c, `/categories/${ch.handle}`)})`), ""] : []
  return listing(c, `/categories/${handles.join("/")}`, cat.name, cat.description, await products(c.countryCode, { category_id: all.length ? withDescendants(all, cat.id) : [cat.id] }), extra)
}

async function collection(c: Ctx, handle: string): Promise<MarkdownPage | null> {
  if (!/^[a-z0-9-]{1,128}$/.test(handle)) return null
  const col = await getCollectionByHandle(handle, c.countryCode).catch(() => null)
  if (!col) return null
  const description = typeof col.metadata?.description === "string" ? col.metadata.description : null
  return listing(c, `/collections/${handle}`, col.title, description, await products(c.countryCode, { collection_id: [col.id] }))
}

async function makers(c: Ctx): Promise<MarkdownPage> {
  const list = await listMakers(c.countryCode).catch(() => [])
  const counts = await Promise.all(list.map((mk) => listMakerProducts(c.countryCode, mk.id, 1, "id").then((r) => r.count)))
  const rows = list.flatMap((mk, i) => (counts[i] > 0 ? [`- [${mk.name}](${twin(c, `/makers/${mk.handle}`)})${[mk.location, mk.description].filter(Boolean).length ? `: ${oneLine([mk.location, mk.description].filter(Boolean).join(" — "))}` : ""}`] : []))
  const out = [`# ${c.t.makers.title}`, "", c.t.makers.intro, "", ...facts(c, "/makers"), "", ...rows, "", `## ${c.t.markdown.links}`, "", `- [${c.t.markdown.page}](${page(c, "/makers")})`, `- [${c.t.markdown.allProducts}](${twin(c, "/store")})`, ...footerLinks(c), ""]
  return { body: out.join("\n"), canonical: page(c, "/makers") }
}

async function maker(c: Ctx, handle: string): Promise<MarkdownPage | null> {
  const mk = await getMaker(c.countryCode, handle)
  if (!mk) return null
  const list = await listMakerProducts(c.countryCode, mk.id, MAX_ROWS, LISTING_FIELDS)
  if (!list.count) return null
  const extra = [...(mk.location ? [`${c.t.markdown.location}: ${mk.location}`, ""] : []), ...(mk.story ? [mk.story.trim(), ""] : []), ...(mk.website ? [`${c.t.makers.website}: ${mk.website}`, ""] : [])]
  return listing(c, `/makers/${handle}`, mk.name, mk.description, list, extra)
}

const postLine = (c: Ctx, p: BlogCard) => `- [${oneLine(p.title)}](${twin(c, postPath(p.slug))}) (${formatPostDate(p.published_at, blogLang(c.countryCode))}${p.category ? `, ${p.category.name}` : ""})${oneLine(p.excerpt) ? `: ${oneLine(p.excerpt)}` : ""}`

async function blogIndex(c: Ctx): Promise<MarkdownPage | null> {
  const data = await listPosts(c.countryCode, { limit: MAX_POSTS }).catch(() => null)
  if (!data) return null
  const posts = [...(data.featured ? [data.featured] : []), ...data.posts.filter((p) => p.id !== data.featured?.id)]
  const out = [`# ${c.t.blog.title}`, "", c.t.blog.intro, "", ...facts(c, config.blogPath), `- ${c.t.markdown.articles}: ${data.count}`, "", ...(posts.length ? [`## ${c.t.markdown.articles}`, "", ...posts.map((p) => postLine(c, p)), ""] : [c.t.blog.empty, ""])]
  out.push(`## ${c.t.markdown.links}`, "", `- [${c.t.markdown.page}](${page(c, config.blogPath)})`, `- [${c.t.markdown.allProducts}](${twin(c, "/store")})`, ...footerLinks(c), "")
  return { body: out.join("\n"), canonical: page(c, config.blogPath) }
}

/** The article's blocks in reading order; products embedded in the text become a link with the price */
async function articleBody(c: Ctx, post: BlogArticle): Promise<string[]> {
  const ids = post.blocks.flatMap((b) => (b.type === "product" ? [b.id] : []))
  const embedded = ids.length ? await products(c.countryCode, { id: ids, limit: ids.length }) : { products: [] as Product[] }
  const byId = new Map(embedded.products.map((p) => [p.id, p]))
  // links written in the editor are market-less ("/products/x"): the market's address, absolute
  const link = (href: string) => (href.startsWith("/") && !href.startsWith("//") ? page(c, href) : href)
  const out: string[] = []
  for (const b of post.blocks) {
    if (b.type === "html") {
      const md = htmlToMarkdown(b.html, link)
      if (md) out.push(md, "")
    } else if (b.type === "image") out.push(`![${oneLine(b.alt).replace(/[\[\]]/g, "")}](${link(b.src)})`, ...(oneLine(b.caption) ? ["", `*${oneLine(b.caption)}*`] : []), "")
    else if (b.type === "youtube") out.push(`[${c.t.markdown.video}](https://www.youtube.com/watch?v=${encodeURIComponent(b.id)})`, "")
    else if (b.type === "faq") out.push(...b.items.flatMap((f) => [`**${oneLine(f.q)}**`, "", f.a.trim(), ""]))
    else if (b.type === "product") {
      const p = byId.get(b.id)
      if (p && !isHiddenProduct(p)) out.push(`- [${oneLine(p.title)}](${twin(c, `/products/${p.handle}`)})${priceRange(p, c.countryCode) ? `: ${priceRange(p, c.countryCode)}` : ""}`, "")
    }
  }
  return out
}

async function article(c: Ctx, slug: string): Promise<MarkdownPage | null> {
  if (!isBlogSlug(slug)) return null
  const data = await getPost(c.countryCode, slug).catch(() => null)
  if (!data) return null
  const { post } = data
  const m = c.t.markdown
  const lang = blogLang(c.countryCode)
  const path = postPath(post.slug)
  const out = [`# ${oneLine(post.title)}`, ""]
  if (oneLine(post.excerpt)) out.push(`> ${oneLine(post.excerpt)}`, "")
  out.push(...facts(c, path), `- ${m.published}: ${formatPostDate(post.published_at, lang, "long")}`)
  if (post.updated_at && post.updated_at.slice(0, 10) !== post.published_at.slice(0, 10)) out.push(`- ${m.updated}: ${formatPostDate(post.updated_at, lang, "long")}`)
  out.push(`- ${m.author}: ${authorName(post)}${post.author?.job_title ? `, ${post.author.job_title}` : ""}`)
  if (post.category) out.push(`- ${m.category}: ${post.category.name}`)
  out.push(`- ${readingTimeLabel(post.reading_minutes, lang)}`, "", ...(await articleBody(c, post)))
  // the article's FAQ, unless it is already in the text as a block
  if (post.faq?.length && !post.blocks.some((b) => b.type === "faq")) out.push(`## ${c.t.product.faqTitle}`, "", ...post.faq.flatMap((f) => [`**${oneLine(f.q)}**`, "", f.a.trim(), ""]))
  if (data.more.posts.length) out.push(`## ${post.category && data.more.same_category ? fill(c.t.blog.moreIn, { name: post.category.name }) : c.t.blog.more}`, "", ...data.more.posts.map((p) => postLine(c, p)), "")
  out.push(`## ${m.links}`, "", `- [${m.page}](${page(c, path)})`, `- [${c.t.blog.allArticles}](${twin(c, config.blogPath)})`, `- [${m.allProducts}](${twin(c, "/store")})`, ...footerLinks(c), "")
  return { body: out.join("\n"), canonical: page(c, path) }
}

/**
 * The Markdown twin of the page at `segments` (market-less, e.g. ["categories", "kitchen"]; [] = the home page), or
 * null when there is no such page (or its feature is off): the route answers 404.
 */
export async function renderMarkdownPage(origin: string, countryCode: string, segments: string[]): Promise<MarkdownPage | null> {
  if (!isMarketCode(countryCode) || !(await getRegion(countryCode))) return null
  const c = ctxOf(origin, countryCode)
  const [first, ...rest] = segments
  const blog = config.blogPath.replace(/^\//, "")
  if (!first) return home(c)
  if (first === "store" && !rest.length) return store(c)
  if (first === "categories") return category(c, rest)
  if (first === "collections" && rest.length === 1) return collection(c, rest[0])
  if (first === "makers" && rest.length <= 1) return rest.length ? maker(c, rest[0]) : makers(c)
  if (first === blog && rest.length <= 1) return (await feature("blog")) ? (rest.length ? article(c, rest[0]) : blogIndex(c)) : null
  return null
}
