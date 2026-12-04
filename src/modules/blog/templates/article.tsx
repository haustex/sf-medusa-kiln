import { authorName, categoryPath, postPath, toPostCard, type BlogArticle, type BlogCard } from "@lib/data/blog"
import { productAlts } from "@lib/data/image-alt"
import { listProducts } from "@lib/data/products"
import { fill, getDictionary } from "@lib/i18n/dictionaries"
import { blogPosting, blogShareImage } from "@lib/seo/blog"
import config from "@theme"
import { breadcrumbList, faqPage, JsonLd } from "@lib/seo/jsonld"
import { isHiddenProduct } from "@lib/util/hidden-products"
import { marketPath } from "@lib/util/market"
import { PRODUCT_CARD_FIELDS, toProductCard } from "@lib/util/product-card"
import { cardRating, getProductRatings } from "@lib/data/reviews"
import { getSiteOrigin } from "@lib/util/site"
import Link from "@modules/common/components/app-link"
import ShareButton from "@modules/common/components/share-button"
import { Page, type ProductCardData, Section, Stack } from "@modules/ds"

import AuthorBox from "../components/author-box"
import FromTheShop from "../components/from-the-shop"
import PostBody from "../components/post-body"
import PostCard, { PostGrid } from "../components/post-card"
import PostCover from "../components/post-cover"
import Toc from "../components/toc"
import { formatPostDate } from "../format"
import { splitForShop } from "../split"

/** Product cards (market prices, photos) for the ids an article mentions; products not sold in this market drop out */
async function productCards(countryCode: string, ids: string[]): Promise<Record<string, ProductCardData>> {
  if (!ids.length) return {}
  const products = await listProducts({ countryCode, queryParams: { id: ids, limit: ids.length, fields: PRODUCT_CARD_FIELDS } })
    .then(({ response }) => response.products)
    .catch(() => [])
  const [ratings, alts] = await Promise.all([getProductRatings(products.map((p) => p.id)), productAlts(countryCode, products.map((p) => p.id))])
  return Object.fromEntries(products.filter((p) => !isHiddenProduct(p)).map((p) => [p.id, toProductCard(p, countryCode, cardRating(ratings.get(p.id)), alts)]))
}

/** The newest products of the market: the "From the shop" band when the post links none */
async function newestCards(countryCode: string, n = 4): Promise<ProductCardData[]> {
  const products = await listProducts({ countryCode, queryParams: { limit: n + 4, order: "-created_at", fields: PRODUCT_CARD_FIELDS } })
    .then(({ response }) => response.products)
    .catch(() => [])
  const kept = products.filter((p) => !isHiddenProduct(p)).slice(0, n)
  const [ratings, alts] = await Promise.all([getProductRatings(kept.map((p) => p.id)), productAlts(countryCode, kept.map((p) => p.id))])
  return kept.map((p) => toProductCard(p, countryCode, cardRating(ratings.get(p.id)), alts))
}

/**
 * An article: big title, cover, text in a 680px column with the contents beside it on wide screens, the products
 * it mentions, and more articles. Used by /blog/{slug} and by the secret preview (`preview`: a note on top, no
 * structured data).
 */
export default async function ArticleTemplate({
  countryCode,
  post,
  more,
  preview,
}: {
  countryCode: string
  post: BlogArticle
  more: { same_category: boolean; posts: BlogCard[] }
  preview?: boolean
}) {
  const t = getDictionary(countryCode)
  const lang = countryCode === "us" ? "en" : "id"
  const href = (p: string) => marketPath(countryCode, p)
  const embedded = post.blocks.flatMap((b) => (b.type === "product" ? [b.id] : []))
  const [origin, cards] = await Promise.all([getSiteOrigin(), productCards(countryCode, Array.from(new Set([...embedded, ...post.product_ids])))])

  const url = `${origin}${href(postPath(post.slug))}`
  const card = toPostCard(post, countryCode, "long")
  const linked = post.product_ids.map((id) => cards[id]).filter(Boolean)
  const shop = linked.length ? linked : await newestCards(countryCode)
  const { before, after } = splitForShop(post.blocks)
  const bodyLabels = { viewProduct: t.blog.viewProduct, playVideo: t.blog.playVideo, videoTitle: t.blog.videoTitle, table: t.blog.tableLabel }
  const categoryHref = post.category ? href(categoryPath(post.category.slug)) : null
  // "Diperbarui …" only when the text changed on a later day than it was published
  const updated = formatPostDate(post.updated_at || post.published_at, lang, "long")
  const showUpdated = updated !== card.dateLabel && new Date(post.updated_at) > new Date(post.published_at)
  const updatedText = t.blog.updated.split("{date}")
  const publishedBy = t.blog.publishedBy.split("{name}")
  // The share button (the product page's): Pinterest pins the cover itself (the wide one when there is one) with its
  // alt text, the share card otherwise; every channel tags the URL with utm_source=share&utm_medium={channel}
  const share = { url, title: post.title, image: post.cover_wide || post.cover || blogShareImage(origin, countryCode, post).url, imageAlt: post.cover_alt || null, labels: { ...t.product.share, button: fill(t.product.share.button, { title: post.title }) } }

  return (
    <Page>
      {!preview && (
        <>
          <JsonLd data={blogPosting(origin, countryCode, post)} />
          {config.breadcrumb.schema && (
            <JsonLd
              data={breadcrumbList([
                { name: t.product.home, url: `${origin}${href("/")}` },
                { name: t.blog.title, url: `${origin}${href("/blog")}` },
                ...(post.category ? [{ name: post.category.name, url: `${origin}${categoryHref}` }] : []),
                { name: post.title },
              ])}
            />
          )}
          <JsonLd data={faqPage(post.faq, url)} />
        </>
      )}

      <article className="content-container flex flex-col gap-section">
        {/* No visual breadcrumb (theme.config.ts breadcrumb; JSON-LD only): the category label above the title links back up, as on the product page */}
        <Stack gap="lg">
          {preview && (
            <p role="status" className="rounded-md bg-default px-stack-md py-stack-sm text-sm">
              {t.blog.preview}
            </p>
          )}
          <header className="blog-column flex flex-col gap-stack-md">
            <div className="flex flex-col gap-stack-sm">
              {post.category && categoryHref && (
                <p className="type-label text-eyebrow">
                  <Link href={categoryHref} className="underline-offset-4 hover:text-link-hover hover:underline" data-testid="post-category">
                    {post.category.name}
                  </Link>
                </p>
              )}
              <h1 className="blog-title">{post.title}</h1>
            </div>
            {/* "12 November 2026 · 1 min read | Published by Nadia Tjipto" — the author part drops to its own line on phones */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-stack-xs text-sm text-muted" data-testid="post-meta">
              <time dateTime={post.published_at}>{card.dateLabel}</time>
              <span aria-hidden="true">·</span>
              <span>{card.readingTime}</span>
              <span aria-hidden="true" className="text-separator max-sm:hidden">
                |
              </span>
              <span className="whitespace-nowrap max-sm:basis-full">
                {publishedBy[0]}
                <span className="font-medium text-foreground">{authorName(post)}</span>
                {publishedBy[1]}
              </span>
            </div>
            {post.excerpt && <p className="type-lead text-muted">{post.excerpt}</p>}
            {showUpdated && (
              <p className="text-sm text-muted">
                {updatedText[0]}
                <time dateTime={post.updated_at}>{updated}</time>
                {updatedText[1]}
              </p>
            )}
          </header>
          {post.cover && (
            <PostCover
              slug={post.slug}
              raw={preview}
              src={post.cover}
              wideSrc={post.cover_wide}
              alt={post.cover_alt}
              shape="article"
              priority
              sizes="(min-width: 1024px) 960px, 100vw"
              className="mx-auto max-w-[60rem]"
            />
          )}
        </Stack>

        <div className="blog-layout">
          <Toc items={post.toc} title={t.blog.toc} />
          <PostBody blocks={before} slug={post.slug} raw={preview} products={cards} labels={bodyLabels} />
          {/* "From the shop" halfway down (split.ts); after the text when the article is short */}
          <FromTheShop className="blog-shop" title={t.blog.fromShop} products={shop} countryCode={countryCode} />
          {after.length > 0 && <PostBody blocks={after} slug={post.slug} raw={preview} products={cards} labels={bodyLabels} />}
          <footer className="flex flex-col gap-section-head">
            {/* "Share" + the round glass share button (share sheet on phones, menu elsewhere), as on the product page */}
            <div className="flex items-center justify-between gap-stack-md border-t border-separator pt-stack-md" data-testid="share-row">
              <p className="text-sm font-medium">{t.blog.share}</p>
              <ShareButton {...share} surface="page" align="end" />
            </div>
            <AuthorBox author={post.author} origin={origin} lang={lang} labels={t.blog} />
          </footer>
        </div>
      </article>

      {more.posts.length > 0 && (
        <Section id="post-more" title={more.same_category && post.category ? fill(t.blog.moreIn, { name: post.category.name }) : t.blog.more} action={{ label: t.blog.allArticles, href: more.same_category && categoryHref ? categoryHref : href("/blog") }}>
          {/* 4 on phones (2 x 2), 3 from md (one row) */}
          <PostGrid className="md:[&>li:nth-child(n+4)]:hidden">
            {more.posts.map((p) => (
              <PostCard key={p.id} post={toPostCard(p, countryCode)} />
            ))}
          </PostGrid>
        </Section>
      )}
    </Page>
  )
}
