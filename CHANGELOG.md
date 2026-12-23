# Changelog

All notable changes to Kiln. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions
follow [Semantic Versioning](https://semver.org).

## [0.26.1] — 2026-12-23

### Fixed
- WebMCP: the product page's buy form carried declarative `toolname="add_to_cart"` attributes from the starter. With
  a real origin trial token that form tool took the name, so on product pages `add_to_cart` was the form (quantity
  only) and not the tool described in README. The attributes are gone: the theme declares no tool in HTML, so with
  `webmcp.enabled: false` no tool is registered at all, and with it on the same tools exist on every page.
- WebMCP: the tools are registered on the checkout too. There `add_to_cart` re-reads the page (no cart panel), and
  `start_checkout` answers that the visitor is already there instead of navigating.

## [0.26.0] — 2026-12-23

### Added
- **WebMCP (experimental, off by default):** `webmcp: { enabled, catalogBase }` in `theme.config.ts`. Where the
  browser offers `document.modelContext` (a Chrome origin trial, M149 to M166, ending 25 May 2027), the shop's pages
  register `add_to_cart`, `get_cart` and `start_checkout` on the visitor's own cart, and with `catalogBase` also
  `search_catalog` and `get_product` through a UCP catalogue API. `add_to_cart` follows the product page and
  `/checkout-link` (quote, hidden and sold-out products are refused). Tools are registered with Chrome's
  `use-webmcp-tool` hook (new dependency, pinned to 0.5.0) in a chunk that is loaded only after the API was found;
  other browsers run one check and download nothing. The origin trial token comes from `WEBMCP_ORIGIN_TRIAL_TOKEN`
  at run time (`Origin-Trial` header) and has to be renewed. See README "WebMCP".

## [0.25.0] — 2026-12-23

### Added
- `social.sameAsOther` in `theme.config.ts` (optional list of URLs): pages of the brand that are not one of the
  social networks, such as a GitHub organization. They are appended to the Organization `sameAs`; `<link rel="me">`
  and the footer do not change.

## [0.24.1] — 2026-12-21

### Fixed
- `/img`: a photo that exists but could not be fetched or encoded answered 404 with a 60 s cache, so a short
  overload right after a deploy showed as missing images. It now answers 503 with `Cache-Control: no-store` and
  `Retry-After`, and the server log gets one `[img] failed …` line with URL, width, format and reason. The source
  fetch has a 20 s timeout.
- `/img`: when the product or article list could not be read (backend busy or restarting), the image index was
  rebuilt without those photos and each of them answered 404. An incomplete list no longer replaces a complete
  index, and while no complete index exists an unknown photo answers 503 like above.

### Added
- `IMG_CACHE_MAX_MB` (default 1500, 0 = no limit): the encoded-image folder (`IMG_CACHE_DIR`) is capped; past the
  limit the least recently used files are removed down to 90%. Put `IMG_CACHE_DIR` on a persistent volume so a
  deploy keeps the encoded images.

## [0.24.0] — 2026-12-21

For AI agents: every catalogue and blog page as Markdown, and the files that let an agent find them. Nothing on
the pages people see changes.

### Added
- Markdown twins of the home page (`/index.md`), all products (`/store.md`), categories, collections, makers
  (`/makers.md`, `/makers/{handle}.md`) and the blog (`/blog.md`, `/blog/{slug}.md`), with the market prefix where
  the market has one, or the page URL with `Accept: text/markdown`. Same data, language and currency as the page:
  product tables with price and stock, article bodies converted from the editor's HTML
  (`src/lib/markdown/pages.ts`, `html-to-markdown.ts`, route `markdown/[[...path]]`). Product and information
  pages already had theirs.
- Every Markdown response names its web page in `Link: <…>; rel="canonical"`; every page with a twin announces
  it in `<link rel="alternate" type="text/markdown">` and in an HTTP `Link` header, next to the sitemap and
  llms.txt (RFC 8288).
- `/pricing.md`: every product's price in each market, one table per market.
- `/store/llms.txt` and `/blog/llms.txt`: the index of one part of the site; `/llms.txt` links them and has a
  "When to use this site" section. `agents.whenToUse` in `theme.config.ts` adds your own lines to it.
- `brand.knowsAbout` in `theme.config.ts`: product terms for the Organization's `knowsAbout` in JSON-LD.
- A request that prefers Markdown for an address that does not exist gets the 404 as Markdown, with links to the
  home page, the catalogue, llms.txt and the sitemap.

### Fixed
- `/blog.md`, `/store.md` and `/index.md` answered an HTML or an empty 404.
- A page without a twin (search, cart, account …) asked for with `Accept: text/markdown` answered 404 instead of
  the page.
- At the edge, the home page, the information pages and the blog could be cached and tagged as HTML when the
  answer was Markdown (`Cloudflare-CDN-Cache-Control` from the page rule); those rules now skip Markdown requests,
  as the product rule did.

## [0.23.3] — 2026-12-14

### Added
- `product.shippingSchema.regions` (optional, per market): the regions of a country you deliver to, when that is
  not all of it (`regions: { us: ["AL", "AZ", …] }`, ISO 3166-2 codes without the country). They become
  `addressRegion` of every `shippingDetails` entry, so the markup no longer claims the whole country. Without it
  nothing changes.

## [0.23.2] — 2026-12-14

### Added
- `product.shippingSchema` (optional): `shippingDetails` on every Offer of the product's structured data, for the
  markets you list. The price is what checkout charges to ship one unit of the variant, asked from
  medusa-fulfillment-zone-rate 0.3.6+ (`/store/zone-rate/item-rates`), one entry per service, with your handling
  days and the service's delivery estimate. Only services with one price for the whole country are published (a
  service priced by province has no single true number); a variant the plugin cannot price, an older plugin or no
  plugin means no shipping in the markup. Default `null`.

### Fixed
- Product JSON-LD: every variant of a `ProductGroup` now has a `description` (its option values, then the product's
  description). Search Console reported "description" missing in merchant listings for products with several
  variants; products with one variant already had it.

## [0.23.1] — 2026-12-12

### Added
- `markets.suggest.countryHeader` (optional): the market banner ("Shopping from the US? Go to the US store") is shown
  only to visitors in the country of the market it points to. The banner asks the new `/api/market-suggest` after
  the page has loaded (once per tab), so pages stay static; no answer means no banner. Without the key nothing
  changes: every visitor of market `on` sees the banner until they close it. Still only a suggestion, never a
  redirect.

## [0.23.0] — 2026-12-12

### Added
- **Checkout link**, off by default (`checkoutLink` in `theme.config.ts`): `GET /checkout-link?products=SKU1:2,SKU2:1&coupon=CODE`
  fills a new cart, applies the coupon and opens the checkout. It is the "checkout URL" of Meta's shops (Facebook,
  Instagram) and works for any channel that can build such a link. Product ids are variant SKUs or variant ids, the
  ids medusa-product-feeds writes into a feed; the market is the one in the address (`/checkout-link`,
  `/id/checkout-link`).
  - The visitor's cart is replaced; the new cart carries `metadata.source = "checkout-link"` and
    `metadata.cart_origin`.
  - Products sold by quote in that market (`product.quote`) and hidden products are never put in the cart.
  - Products that cannot be added and a refused coupon are named on the cart page (new dictionary keys
    `cart.linkItemsFailed`, `cart.linkCouponFailed`); with nothing wrong the visitor lands on the checkout.
  - `utm_*`, `fbclid` and `cart_origin` are passed on.
  - `checkoutLink.countryHeader` (empty by default): on the default market's unprefixed `/checkout-link` only, a
    visitor from another market's country is sent to that market's `/checkout-link`. No other page reads it.
  - `checkoutLink.rateLimit` (30 requests per 60 seconds per visitor address, `checkoutLink.ipHeader`), answered
    with `429`.
  - `noindex`, `no-store`, disallowed in `robots.txt`. Needs Medusa 2.11.2+ (`/store/product-variants`).
- `pnpm test`: unit tests without a framework (`node --test scripts/test/*.test.mjs`), starting with the checkout
  link's parameter reading and rate limit. `scripts/e2e/checkout-link.mjs` checks the route end to end against a
  local backend.

**Upgrading:** add `checkoutLink: { enabled: false, countryHeader: "", ipHeader: "cf-connecting-ip", rateLimit: { max: 30, windowSeconds: 60 } }`
to your `theme.config.ts` (the route reads it).

## [0.22.1] — 2026-12-11

### Changed
- Umami proxy: the visitor's address is read from a single header, the new `analytics.umami.ipHeader` (default
  `cf-connecting-ip`). The fallbacks to `X-Real-IP` and to the first entry of `X-Forwarded-For` are gone: that
  entry is whatever the client sent, so it could be forged. When the header is missing, no address is passed on.
  **Upgrading without Cloudflare:** set `ipHeader` to the header your reverse proxy sets (README, "Visit
  statistics"); a config without the key passes no address on.

## [0.22.0] — 2026-12-11

Visit statistics move from Metricool to a self-hosted Umami, served from the shop's own domain.

### Added
- `analytics.umami` in `theme.config.ts` (`websiteId`, `host`, optional `domains`; off by default): Umami page views
  for every market. The tracker is a `defer` script at `/api/k/s.js` and posts to `/api/k/api/send`; both are route
  handlers that pass the request on to your Umami server, so the page only talks to its own domain. The visitor's
  address and User-Agent are passed along (Umami would otherwise record the storefront server for everyone), and
  only events for your own website id are accepted. Only with `SITE_LIVE=true`; nothing is sent from checkout,
  account, order, transfer, review-link and tracking pages, and their URLs are not reported as a referrer either.

### Removed
- `analytics.metricool` and `src/modules/analytics/metricool.tsx`. **Upgrading:** replace the key in your
  `theme.config.ts` with `analytics: { umami: { websiteId: "", host: "", domains: "" } }` and update the tracker
  named on your privacy page.

## [0.21.3] — 2026-12-10

### Added
- JSON-LD on the pages that had none: information pages without a `schema` in their front matter (policies, …),
  `/makers`, `/makers/{handle}` and the link-in-bio pages now carry a `WebPage` and a `BreadcrumbList`
  (`lib/seo/webpage.ts`), in both markets. A maker's profile also lists the maker as an `Organization` (name,
  description, cover, place, website) that the page is about. Nothing visible changes; like every JSON-LD block it
  is rendered only when `SITE_LIVE=true`.

## [0.21.2] — 2026-12-07

### Fixed
- Product cards: the heart and the "+" were bare white icons and vanished on photos with a white background. Both
  are now small glass discs like the heart on the product page (`glass-photo`: translucent white, blur, hairline and
  soft shadow; 32px, 36px on phones) with an ink icon, always visible, on every card (home, listings, related,
  search, wishlist). The heart is an outline, filled ink when saved. The tap target stays 44px.

### Removed
- `cardIconColor` in `theme.config.ts` and the `k-card-icon` utilities: the discs read on light and dark photos, so
  the option has nothing left to choose. A leftover key in your own config is ignored.

## [0.21.1] — 2026-12-07

Product gallery and cards: a segment bar instead of the counter, the photo itself opens the lightbox, thin shadows.

### Changed
- Gallery: the "1 / 5" counter and the phone dots are replaced by one segment bar centred over the photo's bottom
  edge (phones and desktop): thin flat segments in a small glass pill, the shown one longer and ink, the others grey;
  a click on a segment shows that photo (24px targets; hidden from assistive tech, which has the thumbnails, the
  arrow keys and the status line).
- Gallery: the "Enlarge photo" button is gone. Every photo is covered by a button named "Enlarge photo 1 of 5"
  (`product.zoomPhotoN`) that opens the lightbox on click, tap, Enter or Space, with a zoom-in cursor. Only the shown
  photo is a tab stop; ← → Home End move focus along with the photo, and focus returns to it when the lightbox closes.
- A thin resting shadow (`--k-shadow-photo` in `theme.css`, utility `shadow-photo`) on the gallery photo, its
  thumbnails and the photo of every product card; the card's hover lift keeps its firmer shadow. Not in the lightbox.
- Product card chips (category, sold out, badges) are smaller: `Badge size="xs"`, 22px high, 12px text, 2px 8px
  padding, still glass pills.

## [0.21.0] — 2026-12-07

Product page: the gallery is a carousel with a full-screen lightbox, and the buy row is more compact.

### Changed
- Gallery (`gallery.tsx`, `gallery-frame.tsx`): a carousel on CSS scroll-snap, no library. Phones: full-bleed photo,
  swipe, dots below (the active one stretched), no thumbnails. From `sm`: mouse drag / scroll, round glass arrows on
  hover, a vertical thumbnail strip left of the photo (the active one outlined in ink) and a "1 / 5" counter. The
  wishlist heart and share stay in the photo's top-right corner. Keyboard: ← → Home End on the focused rail, visible
  focus. ARIA: `role="region"` with `aria-roledescription="carousel"`, slides named "Photo 1 of 5", a polite status
  line. The first photo is still the preloaded LCP image, the rest are lazy; the thumbnail strip is absolutely placed
  so nothing shifts (CLS 0); smooth scrolling and transitions are off with `prefers-reduced-motion`.
- Buy row: quantity and "Add" are 40px high from `sm` and 44px on phones (touch target), 15px text, 20px button
  padding, −/+ 32px wide (36px on phones). The price keeps its size and stays centred on the controls. The phone
  sticky bar uses the same button size. A six-digit Rupiah price now fits on one row at 390px.

### Added
- Lightbox (`gallery-lightbox.tsx`, fetched on first use): a click / tap on the photo or the "Enlarge photo" button
  opens the photos full screen on a native `<dialog>`. Swipe or ← → to change, pinch / double-tap / double-click /
  ctrl + wheel to zoom (a zoomed photo pans), close with the button, Escape or a swipe down.
- `product.zoomPhoto` in the dictionaries.

## [0.20.0] — 2026-12-07

Product page: the buy row sits on the price line, and the description has its own accordion row.

### Changed
- Buy box order: title → option chips → one row with the price on the left and quantity + button on the right,
  centred vertically. When the three do not fit (a Rupiah price on a 320–360px phone) quantity + button wrap under
  the price and take the full width (`data-wrapped` on `[data-testid=buy-row]`); nothing overflows.
- The button reads "Add" / "Tambah" (`product.add`), without the price; its accessible name stays "Add to cart" /
  "Tambah ke keranjang" (`product.addToCart`). The phone sticky bar uses the same text.
- Accordions: "Description" (the description only, open) and "Details" (the specification list only, closed), then
  "Shipping & returns" and the rest as before. The specification list no longer repeats the options (the chips show
  them); the Markdown twin of the page keeps those rows.

### Removed
- `product.addToCartPrice` from the dictionaries and the measured "· {price}" part of the button label.

## [0.19.2] — 2026-12-06

### Fixed
- A parent category lists the products of its sub-categories: the category page, its counts in the category rows and
  the home category cards (`withDescendants` in `src/lib/util/categories.ts`). The Store API matches `category_id`
  exactly, so a parent whose products all sit in its children showed "0 products" and lost its card on the home page.

## [0.19.1] — 2026-12-05

### Added
- Cache busting for icons: every icon link, the manifest's icons and the manifest link carry `?v=<hash>` of the
  file's content (`src/lib/seo/icons.ts`), so an icon replaced under the same name is fetched again by browsers and a
  CDN. `/favicon.ico` asked for without the query and the JSON-LD `logo` keep their plain address: purge those at
  the CDN when the files change.

## [0.19.0] — 2026-12-04

Favicons, app icons and the web manifest are set in theme.config.ts.

### Added
- `brand.icons`: `favicon` (one `<link rel="icon">` per entry, optional `media` for a colour scheme), `apple`,
  `manifest` (with `purpose`, so a maskable icon can be listed), `themeColor`, `backgroundColor` and `logo`
  (Organization.logo and the publisher logo of articles).
- `/manifest.webmanifest` (`src/app/manifest.ts`): name and description from `brand`, the rest from `brand.icons`.

### Changed
- The icon files moved from `src/app` to `/public` (`favicon.ico`, `icon.png`, `apple-icon.png`): same addresses for
  `/favicon.ico`, new ones for the other two (`/icon.png`, `/apple-icon.png`, without Next's hash suffix).
- A shop with its own theme.config.ts must add `brand.icons`.

### Removed
- `public/site.webmanifest` (its name and description were not those of the shop); `/manifest.webmanifest` replaces it.

## [0.18.0] — 2026-12-04

Palette presets: the default is neutral black on white again; "Ivory Taupe" and "Sage Green" are one line away.

### Added
- `theme.palettes.ts`: the presets `neutral` (default), `ivoryTaupe` (the default of 0.17.0) and `sageGreen`, and the
  `Palette` type. `colors: palettes.sageGreen` in theme.config.ts switches; your own object of that shape works too.
  `ivoryTaupe` has not been tested since the new roles were added (untested): run `pnpm check:a11y` before using it.
- `colors.link`, `colors.linkHover` (`--k-link`, `--k-link-hover`; Tailwind `text-link`, `hover:text-link-hover`):
  text links and accent icons. `colors.eyebrow` (`--k-eyebrow`; `text-eyebrow`): small uppercase labels.
  `colors.deep` (`--k-deep`; `bg-deep`, `text-deep`): dark banners.
- `colors.brand`: a 50–900 scale (`--k-brand-50` … `--k-brand-900`; `bg-brand-100`, `text-brand-900`, …) the roles
  are picked from. 200 and 300 are for lines and decoration only, never text.

### Changed
- Default colours are the `neutral` preset: ink `#0c0c0c`, inkHover `#2b2b2b`, muted `#696969`, border `#e5e5e5`,
  control `#8a8a8a`, soft `#f5f5f5`, softHover `#ebebeb`, decor `#a3a3a3`. To keep the look of 0.17.0 set
  `colors: palettes.ivoryTaupe`. A shop with its own `colors` object must add `link`, `linkHover`, `eyebrow`, `deep`
  and `brand`.
- Text links (articles and information pages, product notes, shipping/returns lines, sign-in and order links) are
  `link`, `linkHover` under the pointer; eyebrow labels and footer column titles are `eyebrow`. In `neutral` and
  `ivoryTaupe` these are ink and muted as before; `sageGreen` makes them green.
- A hero slide without a photo and the demo notice are `deep` (ink in `neutral`). The "new" badge is `deep` on brand
  100 (was white on ink). Value props icons are `link` (were `decor`).
- The line of the header search field is `control` (was `border`), like every other input.
- The footer gets a `border` hairline on top. The "Kiln" link in its credit is ink at weight 500, underlined under
  the pointer only (the weight keeps it apart from the muted text around it in every preset).
- Loading skeletons use `soft` / `softHover` (were Tailwind greys).

## [0.17.0] — 2026-12-03

"Ivory Taupe": a warm palette on the same white page, and tables that the keyboard can reach.

### Changed
- Default colours: ink `#3a3732` (was `#0c0c0c`), inkHover `#4a4640`, muted `#766759`, border `#e6d8c8` (sand),
  control `#968574`, soft `#faf6ec` (ivory), softHover `#f3ecdd`; the page stays white. Contrast on white / on soft:
  ink 11.9 / 11.0, muted 5.5 / 5.1, control 3.6 / 3.3. A shop with its own `colors` keeps them, but must add
  `colors.decor` and `valueProps` (see Added).
- The line of glass buttons and chips is `border` (was 14% ink); overlays and focus halos are mixed from `ink`
  (were fixed near-black); the Stripe payment form takes `ink`.
- Placeholders of every field are `muted` (were the text colour at 50%: search, price filter). The lines of checkboxes
  and the price fields are `control`; ticked and focused they are ink (focus ring unchanged, ink).
- The shipping rate card's tables were wrapped twice in `.blog-table`.

### Added
- `colors.decor` (`--k-decor`, Tailwind `text-decor` / `border-decor`): decoration only, never text.
- `valueProps.tone`: `"soft"` (default: soft surface, ink text, decor icons) or `"ink"` (the band as before).

### Fixed
- The "Kiln" link in the footer credit is underlined (ink next to muted text is no longer 3:1 apart; axe
  `link-in-text-block`).
- Tables in articles and information pages scroll sideways on phones but could not be focused: the `.blog-table`
  wrapper is now a focusable region with a label (`blog.tableLabel`); axe `scrollable-region-focusable`.

### Added (tooling)
- `scripts/e2e/check-a11y.mjs` (`pnpm check:a11y <base>`): Playwright opens home, a category, a product, the info
  pages, the blog and an article in every market at 390px and 1280px and runs axe-core (WCAG 2.x A/AA rules, new dev
  dependency); any violation fails the run.

## [0.16.0] — 2026-11-23

Option chips like a fashion store, and product notes per product.

### Changed
- Product page options: one line above the chips with the option name in bold and the chosen value after it
  ("**Size** 18×18×7cm", follows the selection); chips are white pills (48px) with a thin grey line, the chosen one
  gets a 2px ink line (no filled background, nothing moves); 8px between the line and the chips, 20px between groups.
- A colour / pattern / finish option whose every value has a variant photo is drawn as round photo swatches (48px,
  chosen = ink ring outside); the chosen value is read from the line above.

### Added
- `theme.config.ts` `product.notes[].metadata`: a row shows only on products whose metadata key is `true` / `"true"`
  (e.g. `metadata: "handmade"`).

### Removed
- Unused dictionary keys `product.handmade`, `product.yes`, `product.faq.foodSafe*`, `origin*`, `unique*` (the
  "handmade" wording was never shown and is not true for every shop).

## [0.15.0] — 2026-11-21

Smart search waits longer when there is nothing else to show.

### Changed
- `theme.config.ts` `searchRewrite.timeoutMs` is now `{ empty, withResults }` (3000 / 1500, was one number): with
  no keyword results the page waits up to `empty` behind four card skeletons and "Looking for similar products…",
  with keyword results already shown it waits `withResults`. The value is sent to the endpoint as `wait`.

## [0.14.0] — 2026-11-21

Smart search.

### Added
- `theme.config.ts` features.searchRewrite (`"auto"`) and `searchRewrite { path, timeoutMs }`: when the keyword
  search of `/search` found less than a page, the page asks a backend endpoint (`GET ?q=&lang=` →
  `{ terms, corrected, no_match }`) for catalog keywords, searches each one and streams the extra products in under
  "Showing results for: …" (`search/smart-results.tsx`, Suspense). The keyword results never wait; a slow or failed
  answer, `no_match` or no terms change nothing. No client JavaScript. Dictionary `listing.searchRewritten`,
  `listing.searchRewriting`. docs/customize.md "Smart search".

## [0.13.0] — 2026-11-21

Header that tucks its second row away, shop.com-like page titles, one type scale.

### Added
- `theme.config.ts` pageHeader `{ align: "center" | "left" }` and `ds/page-header.tsx`: the listing pages (store,
  categories, collections, blog index and categories, search) open with the h1 in the page-title size and the
  category's / collection's / blog category's description as one muted line under it, centred by default. The
  search page's field follows the alignment.
- A fluid type scale with tokens in `src/styles/globals.css` (`--type-h1` … `--type-h4`, `--type-lead`,
  `--type-body`, `--type-xs`): body 16 → 17px (line-height 1.6 for running text), h1 32 → 44 / 700 / -0.03em,
  h2 22 → 28 / 600, h3 18 → 20 / 600, h4 = body / 600, nothing under 13px. `text-xs`, `text-base` and `text-lg`
  follow it, so every page sits on the same scale; new utilities `type-h4`, `type-lead`, `type-caption`.
  `--k-measure` (`max-w-measure`, 40rem ≈ 68 characters) is the reading column of articles and information pages.
- `--space-page-top` (`pt-page-top`, 24px / 32px from lg): the one token for the gap between the header and a
  page's first block (`<Page>`, checkout). Was `stack-md` (16px).

### Changed
- Header: the second row (the category row from md, the search field on phones) slides up behind the top row and
  fades while scrolling down and comes back on scrolling up or near the top, on every width; the row with the logo,
  the search and the icons always stays. Transform + opacity only (CLS 0), 200ms, nothing animates with
  prefers-reduced-motion. Both rows are frost surfaces on a transparent, click-through `<header>`
  (`.header-secondary` in globals.css, `HeaderScroll`).
- Article: the share row (seven brand marks) is replaced by the product page's share button, moved to
  `modules/common/components/share-button` (`surface` "photo" | "page", `align`): the system share sheet on phones,
  a menu with copy link, WhatsApp, Facebook, X, Pinterest (the cover and its alt text) and e-mail elsewhere, the same
  `utm_source=share&utm_medium={channel}` tags. Dictionary `blog.share` is now the label next to it; the menu's
  wording is `product.share`.
- Article text is the body step (16 → 17 / 1.6, was 18 / 1.7), its title, h2 and h3 the site's h1/h2/h3; the
  header column and the text share the reading measure. Information pages use the same measure.
- Listing filters: the currency in the price fields is its own adornment ("Rp | Min", "$ | Max"), in the market's
  notation; option titles are translated like the product page's legends (`Size` → `Ukuran`,
  `src/lib/i18n/option-title.ts`).
- Spacing audit: raw `mt-*` / `gap-*` numbers in the hero slider, value props, blog chips and pagination, the AI
  chat panel, the link-in-bio page, product and post cards replaced by the spacing tokens; the blog category chips
  are the listing's glass chips; `SectionHeader` descriptions and hero copy use `type-body` / `type-lead`;
  `Heading` (common/ui) maps h1/h2/h3 onto `type-h1`/`type-h2`/`type-h3`; the 404 pages use `type-h1`.

### Fixed
- The AI assistant's button no longer jumps up when the market banner comes in (a 0.004 layout shift on every page
  of that market since 0.11.0): on a market with the banner it stays invisible until the banner has decided
  (`k:dock` dispatched before paint) and appears once, in its place. Its "AI" badge is 13px.


No visible breadcrumbs.

### Changed
- `theme.config.ts` breadcrumb `{ visible, schema }` replaces product.breadcrumb and applies to every page: with
  `visible: false` (default) the trail is gone from listings, product, blog, information, makers and tracking pages
  without leaving a gap; the BreadcrumbList structured data stays on the pages that had it (`schema: true`).
- Article: the category is a label above the title linking to the blog category (as on the product page) instead
  of a pill in the meta row.

## [0.11.0] — 2026-11-20

AI assistant (medusa-ai-chat).

### Added
- `theme.config.ts` features.aiChat (`"auto"`): with [medusa-ai-chat](https://www.npmjs.com/package/medusa-ai-chat)
  on the backend, a round glass button bottom right opens the assistant: consent notice before the first message
  (names the model provider, links the privacy page), the Admin's greeting, streamed answers with product cards,
  thumbs up/down, "Chat with our team" (WhatsApp with a server-made summary of the conversation) and the team's
  hours. Hidden when the plugin is missing or switched off in the Admin; over the daily budget only the WhatsApp
  link remains. The button stacks above the market banner and the product page's sticky bar (`data-k-dock`). The
  panel's code loads on the first click, nothing on page load. `modules/ai-chat`, relay `/api/ai-chat/*`
  (publishable key and the visitor's IP forwarded, answer stream piped through), dictionary `aiChat`.
- Information pages as Markdown: `/shipping.md`, `/us/returns.md`, or the page URL with `Accept: text/markdown`
  (`[page]/markdown/route.ts`, rewrites in `next.config.js`): for AI agents and for the assistant's `get_policy`
  tool (`knowledge.pages` in the plugin options).

## [0.10.0] — 2026-11-20

Glass buttons (shop.com-like).

### Added
- `theme.config.ts` buttons: `style` "glass" (default) or "solid", `radius` (pill by default). Secondary/outline
  buttons, chips, the quantity stepper, the sort/filter controls and the new "See all →" pill are translucent
  blurred pills with a hairline (`glass`); the controls over photos (heart, share, card labels, hero buttons)
  `glass-photo` / `glass-dark`. Solid white with an ink line without backdrop-filter, with
  prefers-reduced-transparency, or with `style: "solid"`. `src/styles/globals.css`.

### Changed
- Home sections (categories, featured, journal, carousels): the "See all" text link on the title line is gone; a
  centred "See all →" glass pill sits under the content, whatever the number of items (`ds/section.tsx`;
  `SectionHeader` no longer takes `action`).
- Primary buttons are pills (`buttons.radius`). The header search field is a glass pill; the market banner, the
  share toast, the sticky add-to-cart bar and the product-page heart/share discs use the glass/frost tokens.
  Labels over card photos (`Badge overPhoto`) are glass pills instead of white rectangles. The hero's buttons are
  glass pills (white, dark) on every screen size.

## [0.9.0] — 2026-11-19

Product page: share button, optional breadcrumb.

### Added
- A share button over the product photo, under the wishlist heart (`theme.config.ts` product.share): the system
  share sheet on phones (Web Share API), elsewhere a menu with copy link (toast "link copied"), WhatsApp, Facebook,
  X, Pinterest (main photo + alt text) and e-mail, with `utm_source=share&utm_medium={channel}` on the canonical
  URL. `modules/products/pdp/share.tsx`; texts in dictionary `product.share`; a "mail" mark in `brand/marks.tsx`.
- `theme.config.ts` product.breadcrumb: the visible breadcrumb on the product page can be switched off; the label
  above the title then links to the category (and the maker). The BreadcrumbList structured data stays.

## [0.8.1] — 2026-11-18

### Changed
- Product page: the option legend no longer repeats the selected value at its right ("Size   15×15×8cm"); the
  chips already show it. Colour or image swatches without text, when a theme adds them, should put the value
  after the name instead ("Colour: Natural").

## [0.8.0] — 2026-11-17

Configurable footer.

### Added
- `theme.config.ts` `footer`: `brand` (the logo + tagline, or a QR code under `public/` linked to a page, with a
  heading and a subtitle under it), `shop` (the automatic categories column on/off) and `social` (the profiles as
  a text column under a title instead of icons in the bottom row). Phones: the brand block full width, then the
  columns two by two.
- `social` is now `{ footer, sameAs }`: the networks shown (in the config's order) and the profiles that only go
  into the Organization `sameAs` and one `<link rel="me">` per profile in `<head>`. New networks `threads`,
  `linkedin`, `whatsapp` (`src/lib/social.ts`). `SocialTextLinks` in `modules/brand/social.tsx`.

### Changed
- Links to the brand's profiles carry `rel="me noopener"`; `whatsapp` (a chat line, not a profile) gets plain
  `rel="noopener"` and is left out of the Organization `sameAs`, which now comes from `sameAsUrls()`.
- The footer grid is `grid-cols-2` on phones (was one column, then two from `sm`).

## [0.7.0] — 2026-11-17

Product page revision (desktop and phone, every market).

### Changed
- Layout: gallery and info column 50:50 from `lg` (was 58:42); the info column stays sticky. The first photo is
  requested at 640px on wide screens (`sizes`), not 58vw.
- Wishlist heart: over the top-right corner of the gallery photo (frost disc, translucent white with blur, outline
  heart that fills when saved; new `WishlistHeart` variant `photo`, `Gallery` prop `action`), on desktop and phones.
  Gone from the buy row, which is now the quantity control plus a full-width "Add to cart · price" button. The
  "· price" part is shown whenever the whole label fits on one line in the button (measured; the price is always
  shown above the form and in the phone sticky bar), so EN labels show it from 320px while a long Indonesian label
  with a Rupiah price shows it from about 412px. `BuyBox` lost `heart` and `notes: string[]`; it takes `notes` (rows)
  and `icons` now.
- The three bullet points under the button are an icon list ("shipping & policies"): availability with a package
  icon, the delivery estimate with a truck (moved here from "Shipping & returns"), then `product.notes` from
  theme.config.ts, each `{ icon, text }` (`src/lib/notes.ts` lists the icons; a plain text gets a check). `[label](href)`
  inside a note becomes a link with a dotted underline (market prefix added to relative paths). Icons are plain SVG
  from the server (`ds/icons`), no client islands.
- "Details": a "Finish" row from `metadata.finishing` / `finishing_{lang}` (or `finish`) after "Material"
  (Medusa's `material` field or `metadata.material` / `material_{lang}`); the Indonesian label of the material row is
  "Bahan baku".
- Reviews block rebuilt, full width under gallery and info: average + stars + count with the 5→1 distribution bars,
  a strip of buyers' photos (opens the drawer on "with photos"), the six newest reviews as cards in a horizontal
  rail (stars, title, text clamped to four lines, photo thumbs, avatar initials, name, relative time, verified badge),
  "See all reviews (n)" (a drawer with star / "with photos" filter and newest / highest / lowest sort, pages from
  `/api/reviews`, which now takes `order`, `rating` and `with_images`) and "Write a review" (a sheet that checks the
  visitor's orders through the new `/api/reviews/eligible`: login prompt, nothing to review yet, or the plugin's
  review form per reviewable item). Without reviews: "No reviews yet" with an invitation, no bars. The drawer, the
  write sheet and the form load on first use; the rest is static HTML. `AggregateRating` / `Review` JSON-LD and the
  "{avg} · n reviews" link under the title (now to `#reviews`) remain reviews-only. `reviews-more.tsx` is gone.
- Dictionaries: `product.finish`, `reviews.photosTitle`, `photoFrom`, `railLabel`, `seeAll`, `allTitle`,
  `filter*`, `sortLabel`, `sort`, `noneFiltered`, `empty`, `emptyBody`, `write*`, `toAccount`, `close`.

## [0.6.0] — 2026-11-17

### Added
- Alt texts of product photos from [medusa-image-alt](https://www.npmjs.com/package/medusa-image-alt)
  (`features.imageAlt`, "auto" probes `/store/image-alt` at start). `src/lib/data/image-alt.ts` fetches the texts of
  a page's products in the market's language (image URL → text, cached with the products; the plugin's `revalidate`
  hook posts the handles to `/api/revalidate`). Used in the product gallery (each photo its own text), on product
  cards everywhere (`toProductCard(product, countryCode, rating, alts)`, new `imageAlt` on `ProductCardData`), on
  the cart line and checkout summary thumbnails (`thumbnailAlt` on `CartLineData`, `alts` on `CheckoutSummary`),
  as the Open Graph image's `alt` (`productShareImage(…, alt)`) and in the Product JSON-LD, where a photo with a
  text becomes an `ImageObject` with `caption` (`buildProductStructuredData({ alts })`). Without the plugin
  nothing changes: title on cards and in the share image, "{title} (photo n of m)" in the gallery, decorative
  thumbnails in cart and checkout.

## [0.5.3] — 2026-11-17

### Fixed
- Product page wider than a phone screen: below `lg` the two-column grid had no `minmax(0, …)` column, so the info
  column took the min-content width of the buy row (quantity + "Add to cart · price" + wishlist). The column can
  shrink now. On phones (< sm) the wishlist heart moves to the price line and the "· price" part of the button
  label is hidden (the price is shown above the form), so quantity + button fit from 320px; the selected option
  value in the legend truncates instead of overflowing.
- Description shown twice (first paragraph above the buy box and again in "Details"). The short paragraph above
  is now the product subtitle only; "Details" holds the description plus the specification rows (dimensions,
  material, options, weight, maker, made in). The separate "Specifications" table under the gallery is gone.

### Added
- Option titles translated: `product.optionTitles` in the dictionaries (Size → Ukuran, Color → Warna, …) or
  `option.metadata.title_{lang}`; used in the buy box, the specs, the FAQ and the Markdown view.
- `scripts/e2e/check-overflow.mjs` (`pnpm check:overflow <base>`): Playwright opens home, a category, a product,
  cart, checkout, the information pages, the link page, the blog and an article in every market at 320, 360,
  375, 390 and 412px and fails when `scrollWidth > clientWidth`, listing the elements that stick out.

## [0.5.2] — 2026-11-16

### Added
- Information pages (`content/pages`): front matter `image` + `image_alt` (a photo under the header, nothing when
  unset) and `schema: AboutPage | ContactPage` (JSON-LD of that type plus the Organization). A link with
  `class="button …"` in the markdown renders as a button (no prose underline).

## [0.5.1] — 2026-11-16

### Fixed
- hreflang: an article's alternates name each language's own slug (medusa-blog-seo `alternates`) instead of
  repeating the current slug; a blog category and its pages likewise; a market whose language has no version of
  the page is left out instead of linked to a 404 or a redirect. Pages kept out of the index (filtered or empty
  listings, `noindex` link-in-bio pages) no longer carry hreflang. The home page's alternates are the bare origin,
  like its canonical. `sitemap.xml` uses the same sets, lists every page of `content/pages` (not a fixed list) and
  omits a market's blog listing when it has no articles.

### Added
- `sitemap.paths` in theme.config.ts: routes of the shop's own layer, optionally in some markets only
  (`{ path: "/custom", markets: ["id"] }`), in the sitemap and with matching hreflang.
- `scripts/seo/check-hreflang.mjs`: audits a running store (sitemap + crawl from the home pages): 200, canonical,
  self-reference, reciprocity, x-default, sitemap parity, and that noindex/redirect/404 pages are never alternates.
- `marketUrl(origin, market, path)` and `MarketPaths` in `src/lib/util/market.ts`; `blogMarketPaths` in
  `src/lib/data/blog.ts`.

## [0.5.0] — 2026-11-16

### Added
- The home hero's slides from the Admin with [medusa-hero-banners](https://www.npmjs.com/package/medusa-hero-banners)
  (`features.banners`, `hero.placement`): images with their focal points, texts per language, order and schedule as
  set in Admin → Banners; the plugin's `revalidate` hook (`POST /api/revalidate { hero_banners }`) re-renders the home
  page at once. `hero.slides` in theme.config.ts stays the fallback.
- An optional second, outlined button per slide (`secondary` in `hero.slides`, the plugin's "second button").
- Slides without images: a text panel (ink background, copy centred, white button) instead of a photo; a slide's
  `image` is optional now. When no slide has an image the phone box is square.
- `brand.hideCategories`: top-level categories (handles) left out of the header row, the footer's "Shop" column,
  the home cards, the listing filters and llms.txt; their pages stay reachable.
- `home.promo.image`: an optional 4:3 photo for the promo card.

### Changed
- The text hero (no slides) and the promo card no longer draw an empty grey placeholder where a photo could be: the
  copy takes the space.

## [0.4.1] — 2026-11-15

### Added
- `linkInBio.path` in theme.config.ts: the link-in-bio pages under another segment than `/links` (`"link"` →
  `/link`, `/us/link`, `/link/{handle}`); the `/links…` addresses redirect (308) to the new ones, and canonical,
  hreflang, sitemap, `/l/{key}` and `/api/revalidate` follow. `LINKS_PATH` in next.config.js for the edge-cache rule.

### Fixed
- The share image of a link-in-bio page (`/og/{market}/links/{handle}.png`) stayed in Cloudflare's cache for up to
  seven days after the page changed in the Admin (new avatar, hero or name): it carries the tag `og-links` now and
  `/api/revalidate` purges it with the page.

## [0.4.0] — 2026-11-15

### Added
- Link-in-bio pages (medusa-link-in-bio 0.2): the "hero" profile style — the page's header image full width at the
  top, its aspect ratio reserved (16:9 or 3:2, no layout shift), preloaded as the LCP and served as AVIF/WebP through
  next/image when the host is allowed, cropped around the focal point set in the Admin, fading into the page colour
  over its lower third (CSS mask, so it follows the theme's background); the name and bio rise into its faded edge,
  or, when the page switches `hero_avatar` on, the avatar sits small over the edge above them. Alt texts per language
  and the avatar's focal point from the plugin. The share image `/og/{market}/links/{handle}.png` draws the hero
  behind the name with the same focal point and the same avatar rule.

## [0.3.1] — 2026-11-15

### Fixed
- `/l/{key}` sent an unknown or expired link to the market's `/links` page on the server's own address
  (`http://localhost:8000/links` behind a reverse proxy); it uses the public origin now.

## [0.3.0] — 2026-11-15

### Added
- Link-in-bio pages with [medusa-link-in-bio](https://www.npmjs.com/package/medusa-link-in-bio) (`features.links`,
  `linkInBio.handle`): `/links` (and `/links/{handle}`) in every market, drawn by the storefront in the market's
  language with live prices and stock, no shop chrome and no script except the promo-code copy button; `/l/{key}`
  relays the plugin's counted redirect; share image `/og/{market}/links/{handle}.png`; `/api/revalidate` takes the
  plugin's `link_in_bio` payload; pages without `noindex` in the sitemap; `seed/enable-links.mjs` for the demo backend.
- Products sold by quote (`product.quote`): "Request a quote" where the buy box would be, the lowest price as
  "from", a per-market link or a WhatsApp message; no Product JSON-LD, "price on request" in llms.txt and the
  Markdown product page. Dictionary keys `product.requestQuote`, `requestQuoteNote`, `priceOnRequest`,
  `quoteWhatsapp`.
- `account.links`: extra items in the account navigation, after "Orders".
- `home.promo`: an optional text banner on the home page between the featured products and the value props.
- `brand.legal`: legal name, registration number, address, telephone and contact hours in the Organization schema.
- `NEXT_WORKSPACE_ROOT`: build and trace from a monorepo root when Kiln is one workspace package.
- `/api/revalidate` takes medusa-blog-seo's own `revalidate` payload (`blog_seo`), so the plugin option
  `revalidate: { url, secret }` is enough; the old `{ blog: … }` shape still works.
- `markets.passthrough`: root-level paths served outside the markets (`/ucp`, `/buy`, …); without it the proxy
  rewrote them into the default market and they answered 404.
- The tracking page: another language's address (`/lacak` asked in the US market) redirects to the market's own
  (`/track`), like `/track` itself does in the Indonesian market.

### Changed
- Less JavaScript hydrated with every page: the cart drawer and the phone menu drawer are fetched on the visitor's
  first input and mounted on their first open; a card's quick view is fetched when its "+" is first pressed.
- Icons in server components (header, breadcrumbs, stars, value props, checkout steps, …) are drawn as plain SVG
  (`Icon` in `modules/ds/icons`): lucide-react's components are client components, so each one rendered by a server
  component was shipped and hydrated as its own island (seven on the home page, dozens of stars on a product page).

### Fixed
- Blog category chips no longer list categories without a public article (a chip led to an empty page).
- A link to the page it is on no longer prefetches (Next 16 asked for a per-segment prefetch that answered 404 on
  self-hosted dynamic pages and logged an error in the console, e.g. the product's name in the cart drawer).
- The blog index shows the category chips when its only article is the featured one (they sat in the grid, which was empty).

## [0.2.0] — 2026-11-13

### Added

- `markets.suggest` in theme.config.ts: a dismissible pill on one market pointing to another ("Shopping from the
  US? → Go to the US store"), no geo-IP, shown after the fonts load so it never shifts the layout.
- `text` in theme.config.ts: your own wording on top of the dictionaries, per language, only the keys you change.
- `redirects` in theme.config.ts: permanent redirects (308) for pre-theme addresses, matched without the market
  prefix and answered in the same market, with `:name` and `:name*` parameters.
- `images.route` in theme.config.ts: product and article photos served by the storefront at
  `/img/{products|blog}/{name}-{width}-{hash}.{avif|webp|jpg}` (sharp, disk cache, immutable), named after the
  handle or slug; the index behind the URLs is built from the store API, no backend route needed. `images.segments`
  sets the URL segments, also for the `/og` share images.
- `/brand/wordmark.png` and `/brand/logo.png`, drawn from `brand.logo` (e-mails, invoices, Organization.logo).
- Bank transfer at checkout with [medusa-payment-manual-transfer](https://www.npmjs.com/package/medusa-payment-manual-transfer):
  "Place order" opens `/transfer/{order}?token=…` (bank details, payment reference, deadline, pro-forma invoice,
  proof upload) in the plugin's own component restyled with Kiln's tokens; the order page in the account links to
  it; the order-transfer accept/decline page for Medusa's order transfers. Needs `MANUAL_TRANSFER_PROXY_SECRET`.
- QRIS and virtual accounts (Indonesia) at checkout with [medusa-payment-doit](https://www.npmjs.com/package/medusa-payment-doit):
  method picker with fees, QR code / VA number with countdown and status polling, hosted-page option
  (`NEXT_PUBLIC_DOIT_REDIRECT_TO_HOSTED`). Both switch on when the backend registers the provider and need no
  config in the theme; `seed/enable-payments.mjs` enables them on the demo backend.
- Shipping with [medusa-fulfillment-zone-rate](https://www.npmjs.com/package/medusa-fulfillment-zone-rate)
  (`features.tracking`): delivery estimates and service notices on the checkout options, the plugin's refusal
  message in place of a price, "Delivery after dispatch" on the product page, `{{rates}}` rate-card tables on the
  shipping page, the live tracking page at `/track` (per-language address from the dictionary, `/lacak` in
  Indonesian) with lookup form and Server-Sent Events relay, shipments with timeline and photos on the account's
  order page, footer link. Needs `ZONE_RATE_PROXY_SECRET`; `seed/enable-shipping.mjs` for the demo backend.
- Free-shipping nudge in Kiln's own style and words (card on the catalogue pages, inline in the cart) for a
  shipping option priced 0 above an `item_total` rule; the demo seed adds "Free shipping" over $100. Below the
  threshold Medusa lists that option without a price; the delivery step leaves it out instead of showing "–".
- `brand.timeZone` in theme.config.ts (shipping dates, tracking times).
- Review-request magic link page `/review/{token}` (medusa-reviews-wishlist `review_requests.link_url`): the open
  items of the order, one form each, in the market's language; the review form (also in the account) takes up to
  three photos through `/api/reviews/upload`. Opt-out page `/review/unsubscribe/{id}` in the shop's design for the
  e-mail's unsubscribe link (`/api/reviews/unsubscribe`). Both never indexed or cached.
- `analytics.metricool` in theme.config.ts: Metricool's page-view tracker (no cookies), only with `SITE_LIVE=true`
  and never on the per-visitor pages.

### Fixed

- `/products/{handle}.md` and the page URL with `Accept: text/markdown` answered 404: the rewrites in next.config.js
  pointed at a route that did not exist. The Markdown page (title, description, specifications, variants with
  prices and stock, FAQ, delivery estimate, information-page links) is in the market's language; llms.txt mentions it.
- Edge-cache rules (Cache-Tag, Cloudflare TTL) and the no-prefetch list covered the `/us` prefix only; they apply to
  every market prefix now. A Haus Kayu-only order-claim call that nothing used is gone.
- A dot in a per-visitor address (`/review/unsubscribe/revreq_….<signature>`) was taken for a file by the proxy and
  answered 404 on the default market.
- The no-store / noindex / no-referrer headers of the wishlist, review and preview pages applied to `/us/…` only; they
  now cover every market prefix.
- The sitemap and llms.txt read the blog index with fields medusa-blog-seo does not return (`slug`, `title_en`),
  so every article URL was `/blog/undefined`; they now use the per-language slugs and copy, and the sitemap lists
  each language's URL as an alternate of the others.
- Product and article share images (`/og/…/{segment}/…`) looked their photo up on a Haus Kayu-only backend route;
  they use the store API index now.

## [0.1.0] — 2026-11-13

First public release.

### Storefront

- Next.js 16 App Router, server components and ISR; Tailwind CSS v4 + HeroUI v3; one config file
  (`theme.config.ts`) for brand, markets, colours, radii, font, feature switches, listing filters and hero slides.
- Markets: one unprefixed default market plus prefixed ones (`/id/…`), each with its own currency, language and
  dictionary; hreflang alternates on every page.
- Pages: home (hero slider, categories, makers, journal teasers), listing with filters and search, product page
  with gallery, options, notes and reviews, cart, three-step checkout (address, delivery, payment), order
  confirmation, account (profile, addresses, orders, reviews, wishlist), makers list and profile, six markdown
  information pages per language (`content/pages`).
- Payments: Stripe Payment Element (cards, wallets, 3-D Secure) through Medusa's Stripe provider, with the
  system "pay later" provider for development.
- Optional integrations detected at start: `medusa-reviews-wishlist` (reviews, wishlist), `medusa-blog-seo`
  (journal with categories, authors, RSS), a Meilisearch search route; the storefront degrades without them.
- SEO: metadata and canonical per page, `sitemap.xml` with alternates, `robots.txt`, JSON-LD (Organization,
  WebSite, Product, BreadcrumbList, ItemList, Article), `llms.txt` and `llms-full.txt`; `SITE_LIVE=false` keeps a
  deployment out of the index.
- Performance: only the first hero slide is preloaded, the others load when the browser is idle; AVIF/WebP via
  `next/image`; Lighthouse mobile 87–91 for the home page on a 2-vCPU host (see `docs/lighthouse.md`).
- Cache: tagged fetch cache with `/api/revalidate` (secret header) that re-renders pages and purges Cloudflare
  by Cache-Tag when configured.
- `KILN_DEMO_NOTICE=true` shows a one-line demo notice above the header.

### Tooling

- Demo seed (`seed/`): two regions (USD, IDR), six categories, four makers, thirteen products with generated CC0
  images, four journal articles.
- `scripts/e2e/checkout-stripe.mjs`: scripted checkout with the Stripe test cards (success, 3-D Secure,
  decline) or the development provider, against a local or hosted storefront.
- `Dockerfile` for the standalone server; `docs/deploy-vercel.md` for Vercel.

[0.5.0]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.5.0
[0.4.1]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.4.1
[0.4.0]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.4.0
[0.3.1]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.3.1
[0.3.0]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.3.0
[0.2.0]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.2.0
[0.1.0]: https://github.com/haustex/sf-medusa-kiln/releases/tag/v0.1.0
