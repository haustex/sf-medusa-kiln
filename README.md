# Kiln

An open-source storefront theme for [Medusa](https://medusajs.com) 2.x: Next.js 16 (App Router, server components,
ISR), Tailwind CSS v4 and HeroUI v3. Black on white, one font, a lot of air: the product photos do the talking.

Built by [Haus Kayu](https://hauskayu.com) for its own shop and shared as a template. MIT.
Bahasa Indonesia: [README.id.md](README.id.md).

Demo: [kiln.hauskayu.com](https://kiln.hauskayu.com) (Stripe test mode, the data is reset every night).

| Home | Listing | Product | Journal |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/readme/home-desktop.png) | ![Listing](docs/screenshots/readme/store-desktop.png) | ![Product](docs/screenshots/readme/product-desktop.png) | ![Journal](docs/screenshots/readme/blog-desktop.png) |

## What you get

- **Catalogue**: home (promo hero with schedule, category tiles, product rails, journal band), listings for the whole
  store, categories and collections with filters that need no search engine (price, options, metadata attributes,
  maker, rating, stock, sort: all plain URL queries), product page (gallery, buy box, sticky bar on phones,
  accordions, specifications from metadata, reviews, more from the maker), quick view, search.
- **Shopping**: cart drawer and cart page, checkout in three steps (address, delivery, payment), Stripe's Payment
  Element (card, wallets, redirect methods), order confirmation, customer account (orders, addresses, profile,
  reviews), wishlist for guests and customers. Reviews with photos from the account or from the review-request
  e-mail's magic link (`/review/{token}`), one-click unsubscribe page (`/review/unsubscribe/{id}`).
- **Content**: a journal with categories, pagination, table of contents, FAQ blocks, "from the shop" product
  cards, share row, author box, RSS feed and secret previews, through [medusa-blog-seo](https://www.npmjs.com/package/medusa-blog-seo).
  Information pages (shipping, returns, contact, privacy, terms, about) as markdown files per language, and
  maker pages (list + profile with story and products) built from Medusa collections.
- **Markets**: several Medusa regions as markets with their own language, currency and URL prefix. The default
  market can live at `/` (the others at `/id/…`), or every market can keep its prefix like the official starter.
  Product content comes translated from Medusa's Translation Module; the UI strings ship in English and Indonesian.
- **SEO**: metadata and canonical/hreflang on every page, JSON-LD (Organization, WebSite, Product, BreadcrumbList,
  Article, FAQ), sitemap with language alternates and images, robots that welcome AI crawlers, generated share
  images (`/og/…`), every page as Markdown for agents (`/index.md`, `/products/x.md`, `/blog/y.md`),
  `pricing.md`, `llms.txt` and `llms-full.txt`
  (the store described for AI assistants: markets, categories, makers, information pages, journal, every product
  with prices per market), a pre-launch switch that keeps the whole site noindex until `SITE_LIVE=true`.
- **Speed**: static pages regenerated every minute and purged on demand (`/api/revalidate`, Cloudflare cache
  tags), one self-hosted font file (Inter, 40 KB) with metric fallbacks, explicit image sizes, little client-side
  JavaScript. Lighthouse (mobile, local production build): see [docs/lighthouse.md](docs/lighthouse.md).
- **Optional integrations switch themselves on**: reviews and wishlist
  ([medusa-reviews-wishlist](https://www.npmjs.com/package/medusa-reviews-wishlist)), the journal
  (medusa-blog-seo), an AI shopping assistant with WhatsApp handover
  ([medusa-ai-chat](https://www.npmjs.com/package/medusa-ai-chat)), a Meilisearch route and a smart-search endpoint
  (query → catalog keywords, streamed under the keyword results) are probed once at start; a backend without them
  gets a storefront without hearts, stars, a journal link or a chat button, and search falls back to Medusa's own.
- **One config file**: `theme.config.ts` holds the brand, logo, social profiles, markets, colours, radii, frosted
  surfaces, font, feature switches, listing filters, product notes, products sold by quote, account links, hero
  slides, a home banner, contact and analytics. Every colour and
  radius becomes a CSS variable, so the whole look changes without touching a component.
  See [docs/customize.md](docs/customize.md).

## Requirements

- Node 22+, pnpm 10.
- A Medusa 2.22+ backend with at least one region, a sales channel and a publishable API key. The demo seed
  (`seed/`) creates all of it for a fictional studio, Tilde Goods, in two markets (USD and IDR).
- Optional: `medusa-reviews-wishlist` ≥ 0.1.2, `medusa-blog-seo` ≥ 0.1.3, Stripe keys,
  `medusa-payment-manual-transfer` ≥ 0.1.4, `medusa-payment-doit` ≥ 0.1.5 (see Payments),
  `medusa-fulfillment-zone-rate` ≥ 0.3.2 (see Shipping), a
  `/store/meilisearch/products` route in the backend (see `src/lib/data/search.ts` for the contract).

## Quick start

```bash
# 1. The backend (any Medusa 2.22+ project). Optional plugins in medusa-config.ts:
#    { resolve: "medusa-blog-seo", options: { storefront_url: "http://localhost:9720",
#        routing: { category: "kategori", preview: "pratinjau" } } },   // Kiln's blog folders (docs/customize.md, blogPath)
#    { resolve: "medusa-reviews-wishlist", options: { storefront_url: "http://localhost:9720" } },
#    Demo catalogue (two regions, a sales channel + key, categories, 13 products):
cp seed/seed-kiln.ts <backend>/src/scripts/ && mkdir -p <backend>/static/demo && cp seed/images/*.jpg <backend>/static/demo/
cd <backend> && npx medusa exec ./src/scripts/seed-kiln.ts     # prints the publishable key

# 2. The storefront
cp .env.example .env            # backend URL, publishable key, site origin
pnpm install
pnpm dev                        # http://localhost:9720
```

`.env` keys: `NEXT_PUBLIC_MEDUSA_BACKEND_URL` (and `MEDUSA_BACKEND_URL_INTERNAL` when the server reaches Medusa on
another address), `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_BASE_URL`, optional `NEXT_PUBLIC_MEDIA_URL`,
`MEILISEARCH_HOST` / `MEILISEARCH_SEARCH_KEY`, `NEXT_PUBLIC_STRIPE_KEY`, `MANUAL_TRANSFER_PROXY_SECRET`,
`NEXT_PUBLIC_DOIT_REDIRECT_TO_HOSTED`, `ZONE_RATE_PROXY_SECRET`, `REVALIDATE_SECRET`, `SITE_LIVE`, `KILN_FEATURE_*`. Demo articles: `node seed/seed-blog.mjs` once the backend runs with medusa-blog-seo.

Production: `pnpm build` produces a standalone server (`.next/standalone`, `output: "standalone"`); run it with
`node .next/standalone/server.js` behind any reverse proxy or CDN. `SITE_LIVE` and `NEXT_PUBLIC_*` are read at
build time.

## Payments

Checkout lists the payment providers enabled on the region; Medusa's `pp_system_default` ("Pay later", for
development) and any provider that completes with "Place order" alone work as they are. Three providers have their
own screens built in, each switched on by nothing more than the backend having it:

| Provider | Backend | In Kiln |
| --- | --- | --- |
| **Stripe** (`pp_stripe_*`) | `@medusajs/medusa/payment-stripe`, `STRIPE_API_KEY` | Payment Element inside the option (card, wallets, redirect methods back through `/api/payment-return`); `NEXT_PUBLIC_STRIPE_KEY` in `.env` |
| **Bank transfer** (`pp_manual-transfer_manual-transfer`) | [medusa-payment-manual-transfer](https://www.npmjs.com/package/medusa-payment-manual-transfer) | "Place order" creates the order and opens `/transfer/{order}?token=…`: bank details, reference, deadline, pro-forma invoice, proof upload (also from the account's order page); set `MANUAL_TRANSFER_PROXY_SECRET` in both `.env` files |
| **QRIS / Virtual Account** (`pp_doit_doit`, IDR) | [medusa-payment-doit](https://www.npmjs.com/package/medusa-payment-doit) | method picker with fees, then the QR code or VA number with countdown and polling; the order is placed when doit.id confirms. Credentials in Admin → Settings → doit.id |

The plugin texts are in English and Indonesian and follow the market's language. A provider of your own gets a
branch in `src/modules/checkout/components/payment.tsx` next to these (docs/customize.md, "Payment providers").

Backend side (`medusa-config.ts`), all three together:

```ts
plugins: [
  { resolve: "medusa-payment-manual-transfer", options: { notifications: { paymentUrl: "https://your-store.com/transfer/{order_id}?token={token}" } } },
  { resolve: "medusa-payment-doit", options: {} },
],
modules: [
  {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [
        { resolve: "@medusajs/medusa/payment-stripe", id: "stripe", options: { apiKey: process.env.STRIPE_API_KEY, webhookSecret: process.env.STRIPE_WEBHOOK_SECRET, capture: true } },
        { resolve: "medusa-payment-manual-transfer/providers/manual-transfer", id: "manual-transfer", options: { referencePrefix: "MT", deadlineBusinessDays: 3, timezone: "Asia/Jakarta" } },
        { resolve: "medusa-payment-doit/providers/doit", id: "doit", options: {} },
      ],
    },
  },
]
```

Then `medusa db:migrate`, enable each provider on its regions (Admin → Settings → Regions, or
`node seed/enable-payments.mjs` for the demo), a bank account in Settings → Manual transfer, a Stripe webhook at
`<backend>/hooks/payment/stripe_stripe` and the doit.id webhook at `<backend>/hooks/payment/doit_doit`. Secrets:
`STRIPE_API_KEY`, `MANUAL_TRANSFER_SECRET`, `MANUAL_TRANSFER_PROXY_SECRET`, `DOIT_ENCRYPTION_KEY` (each plugin's
README has the details).

## Shipping

With [medusa-fulfillment-zone-rate](https://www.npmjs.com/package/medusa-fulfillment-zone-rate) in the backend
(calculated rates by zone and chargeable weight, shipments with tracking numbers and e-mails) checkout shows each
option's delivery estimate and the plugin's own message when it refuses an address or a product without a size,
the product page says how long delivery takes after dispatch, `{{rates}}` on the shipping page prints the rate
card, `/track` (Indonesian: `/lacak`) is a live tracking page and the account's order page lists the shipments
with their timeline and photos. Nothing to configure in the theme beyond `ZONE_RATE_PROXY_SECRET`; details in
docs/customize.md "Shipping and tracking". `seed/enable-shipping.mjs` switches it on for the demo backend.

## Visit statistics

Optional: page views in your own [Umami](https://umami.is) server. Fill in `analytics.umami` in `theme.config.ts`
(`websiteId`, `host`); the tracker and its events then go through the storefront (`/api/k/…`), so the browser only
talks to your shop's domain. Details in [docs/customize.md](docs/customize.md).

Because the storefront passes the events on, it also tells Umami the visitor's address (for countries and visitor
counts). It reads that address from one request header, `analytics.umami.ipHeader`:

- **Behind Cloudflare** (the default): `"cf-connecting-ip"`. Cloudflare sets it itself; nothing to do.
- **Without Cloudflare**: set `ipHeader` to the header your own reverse proxy sets from the connection, e.g.
  `"x-real-ip"` (Caddy: `header_up X-Real-IP {client_ip}`; nginx: `proxy_set_header X-Real-IP $remote_addr;`).
  Use a header the proxy overwrites, not one it passes through from the client.

A raw `X-Forwarded-For` is never used: its first entry is whatever the client sent. When the header is missing, no
address is passed on and Umami records the storefront server's address instead.

## Checkout link (Meta shops and other channels)

Optional, off by default: `/checkout-link?products=SKU1:2,SKU2:1&coupon=CODE` puts those products in a new cart,
applies the coupon and opens the checkout. This is the "checkout URL" Meta asks for when a Facebook or Instagram
shop checks out on your website; any channel that can build such a link can use it.

```ts
// theme.config.ts
checkoutLink: { enabled: true, countryHeader: "", ipHeader: "cf-connecting-ip", rateLimit: { max: 30, windowSeconds: 60 } },
```

- **Product ids** are variant SKUs, or variant ids (`variant_…`) for variants without one: the ids
  [medusa-product-feeds](https://github.com/haustex/cm-medusa-product-feeds) writes into a catalog feed. An id may
  not contain a comma. Needs Medusa 2.11.2 or newer (the Store API's `/store/product-variants`).
- **The market is in the address:** `/checkout-link` is the default market, `/id/checkout-link` the market `id`.
  Register the address of the market the channel sells in.
- **One address for every country** (`countryHeader`): a channel may accept a single URL and send no country.
  With `countryHeader: "cf-ipcountry"` (Cloudflare), the default market's `/checkout-link` sends a visitor whose
  country is another market's code to that market's `/checkout-link`, parameters included. Only this route reads
  the header; no other page redirects by country. Use a header your proxy sets itself.
- **The cart is replaced**, not added to: a channel sends the whole cart each time. The visitor's previous cart
  stays in the backend, only their cookie moves to the new one. New carts carry `metadata.source =
  "checkout-link"` and `metadata.cart_origin` (`facebook`, `instagram`, `meta_shops`, …), so you can tell them
  apart and clean abandoned ones up.
- **When something cannot be done** (an unknown or sold-out product, a product not sold in this market or sold by
  quote there, a refused coupon), the rest is still added and the visitor lands on the cart page, which names what is missing. When
  everything worked they land on the checkout. A link without readable products goes to the cart and creates
  nothing.
- `utm_*`, `fbclid` and `cart_origin` are passed on to the page the visitor lands on.
- **Rate limit:** `rateLimit.max` requests per `windowSeconds` for one visitor address (`ipHeader`, as for visit
  statistics), then `429`; `max: 0` switches it off. It is counted in memory per server process.
- The address is `noindex`, never cached, and disallowed in `robots.txt`.

In Meta Commerce Manager, enter `https://your-shop.example/checkout-link` as the shop's checkout URL and run Meta's
validation there. Try it yourself first: `https://your-shop.example/checkout-link?products=<SKU>%3A2&coupon=<CODE>`.

## WebMCP (experimental)

Optional, off by default. [WebMCP](https://webmachinelearning.github.io/webmcp/) lets a page offer tools to an AI
agent running in the visitor's browser through `document.modelContext`, so the agent calls "add to cart" instead of
guessing at buttons. With it on, the shop's pages register:

| Tool | What it does |
| --- | --- |
| `search_catalog`, `get_product` | Read the catalogue through your UCP catalogue API (only with `catalogBase`) |
| `add_to_cart` | Adds a variant to the visitor's own cart and opens the cart panel |
| `get_cart` | Reads the visitor's own cart |
| `start_checkout` | Takes the visitor to the checkout page; they pay there themselves |

```ts
// theme.config.ts
webmcp: { enabled: true, catalogBase: "/ucp/v1" }
```

**Experimental: read this before switching it on.**

- WebMCP is a Community Group draft, not a web standard, and it has changed shape several times already. Today it
  only exists in Chrome, as an **origin trial from Chrome 149 to 166 that ends on 25 May 2027**. Whether and how it
  ships after that is undecided; a Kiln update may be needed when the API changes.
- **The token must be renewed.** Register your origin for the "WebMCP" trial at
  <https://developer.chrome.com/origintrials/#/register_trial/4163014905550602241> and put the token in the
  storefront's environment as `WEBMCP_ORIGIN_TRIAL_TOKEN`. It is read at run time and sent as the `Origin-Trial`
  response header on pages, so a new token needs a restart, not a build. Tokens expire: Chrome mails a renewal link
  before that, and an expired token simply switches the tools off for visitors. Without a token the tools exist only
  in a Chrome started for testing (`chrome://flags/#enable-webmcp-testing`).
- A browser without `document.modelContext` (every other browser, and Chrome without the trial) runs one check and
  downloads nothing more. Where the API exists but has another shape, or a registration fails, nothing happens and
  nothing is logged.

How it behaves:

- `add_to_cart` follows the product page and `/checkout-link`: a product sold by quote in that market
  (`product.quote`), a hidden product or a sold-out variant is refused with the reason, and one call adds 1 to 10
  units. It is the visitor's cookie cart, so the header count and the cart panel show what the agent did.
- No tool takes payment or places an order. `start_checkout` only navigates.
- The same tools exist on every shop page and on the checkout (there `add_to_cart` re-reads the page instead of
  opening the cart panel). The theme declares no tool in HTML (`toolname` form attributes): with `enabled: false`
  nothing is registered at all.
- A tool never throws: every failure comes back as `{ error: "…" }`.
- `catalogBase` is the address of a UCP catalogue API that answers `POST {catalogBase}/catalog/search` and
  `POST {catalogBase}/catalog/lookup`. Leave it empty and the two catalogue tools are not registered.
- Registration uses Chrome's own React hook, [`use-webmcp-tool`](https://github.com/GoogleChromeLabs/use-webmcp-tool)
  (pinned to an exact version), loaded only after the API was found.

## Folders

```
theme.config.ts        brand, markets, colours, radii, font, features, listing, hero, contact
src/app/[countryCode]  pages: (main) home, store, categories, collections, products, search, cart, wishlist,
                       blog, account, order, review, track, transfer, design; (checkout)
src/app/api            cart, health, payment-return, manual-transfer (proof/invoice relay), zone-rate (tracking relay), revalidate, reviews, wishlist
src/app/og             generated share images
src/modules/ds         the design system (cards, grids, sections, price, stars, sheet, carousel)
src/modules/*          home, layout, products, store, cart, checkout (+ doit), manual-transfer, tracking, shipping, account, order, reviews, blog, wishlist, brand
src/lib                data (Medusa SDK), i18n, listing filters, seo, util, features.ts
src/styles             globals.css (tokens, type scale, utilities), theme.css (HeroUI mapping), fonts
seed                   demo catalogue, articles and generated images (CC0)
docs                   customize.md, lighthouse.md, plan, mockups, screenshots
```

## Status

Kiln is young. Not in the theme yet: an order-tracking page, a product image resizer (images are served by the
backend as they are) and a Google Merchant feed. The journal and the account's review tab need their plugins.

## Development

[CONTRIBUTING.md](CONTRIBUTING.md) describes the local setup, the demo content, the Stripe test setup, how to
test the storefront with the optional integrations switched off, and the checks before a commit
(`pnpm typecheck`, `pnpm lint`, `pnpm test`).

## Docker or Vercel

On Vercel import the repository, set the environment variables and add the domain: [docs/deploy-vercel.md](docs/deploy-vercel.md).

`Dockerfile` builds the standalone server (port 8000). The static pages are rendered during the build, so the
backend must be reachable then: `docker build --network host --build-arg NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_… 
--build-arg NEXT_PUBLIC_MEDUSA_BACKEND_URL=https://api.example.com --build-arg NEXT_PUBLIC_BASE_URL=https://shop.example.com 
--build-arg MEDUSA_BACKEND_URL_INTERNAL=http://127.0.0.1:9000 --build-arg SITE_LIVE=true -t kiln .`
Run it with the same `MEDUSA_BACKEND_URL_INTERNAL` (and `REVALIDATE_SECRET`, `NEXT_PUBLIC_STRIPE_KEY` when used).
`KILN_DEMO_NOTICE=true` shows a one-line "demo store" notice above the header.

## Sponsors

This theme is free and MIT licensed, maintained by a small furniture workshop in Jepara, Indonesia. If it saves you
time, [sponsor Haus Kayu on GitHub](https://github.com/sponsors/haustex).
<br>Theme ini gratis (MIT) dan dirawat oleh workshop furnitur kecil di Jepara. Kalau theme ini menghemat waktumu,
[dukung Haus Kayu lewat GitHub Sponsors](https://github.com/sponsors/haustex).

### Business sponsors

_Your logo here. [Become a Business sponsor](https://github.com/sponsors/haustex) ($50/month)._

### Backers

_Your name here. [Become a Backer](https://github.com/sponsors/haustex) ($10/month)._

## Licence

MIT. Fonts, icons and the Medusa starter this theme grew from are credited in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The demo brand Tilde Goods, its makers and its images are
fictional and generated (CC0). The footer credit line ("Theme Kiln by Haus Kayu") is optional:
`brand.credit: false` in `theme.config.ts`.
