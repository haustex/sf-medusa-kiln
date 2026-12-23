/**
 * Kiln theme configuration: everything a shop changes to make the storefront its own.
 * Colours, radii and fonts become CSS variables on <html> (see src/app/[countryCode]/layout.tsx);
 * markets drive routing (src/lib/util/market.ts, src/proxy.ts); the rest is read by the components that need it.
 * Keep this file free of secrets: it is imported by client components too.
 */
/** One string for every language, or one per dictionary code: { en: "Help", id: "Bantuan" } */
export type Localized = string | Record<string, string>

export type HeroSlideConfig = {
  /** Stable id (dots, keys) */
  id: string
  title: Localized
  subtitle?: Localized
  cta: Localized
  /** Market-relative path ("/store") or absolute URL */
  href: string
  /** Optional second, outlined button */
  secondary?: { cta: Localized; href: string }
  /** Desktop (12:5, e.g. 1920×800) and phone (4:5, e.g. 840×1050) images, from /public or any URL; none = a text panel */
  image?: { desktop: string; mobile: string }
  alt?: Localized
  /** Optional schedule, ISO 8601 (e.g. "2026-12-01" or "2026-12-01T00:00:00+07:00") */
  start?: string
  end?: string
}

import type { Dictionary } from "./src/lib/i18n/dictionaries"
import { palettes, type Palette } from "./theme.palettes"
import type { ProductNote } from "./src/lib/notes"
import type { SocialNetwork } from "./src/lib/social"

/** Every key optional, at any depth: `text` below overrides only what it names */
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] }

export type MarketConfig = {
  /** Medusa region country code (lower case), e.g. "us" */
  countryCode: string
  /** BCP 47 locale sent to Medusa (`x-medusa-locale`) and used for Intl formatting */
  locale: string
  /** <html lang> */
  htmlLang: string
  /** hreflang value in <link rel="alternate"> */
  hreflang: string
  /** Region currency code (lower case) */
  currency: string
  /** Dictionary used for UI texts (src/lib/i18n) */
  dictionary: "en" | "id"
  /** Label in the footer market switch */
  label: string
}

const config = {
  brand: {
    name: "Tilde Goods",
    /** Title suffix: "{page} | Tilde Goods" */
    titleSuffix: "Tilde Goods",
    tagline: { en: "Small-batch objects for the home, made by independent makers.", id: "Benda rumah dalam jumlah kecil, dari pembuat independen." } as Localized,
    /** Short line under the logo in the footer; the demo content is fictional */
    footerText: { en: "Every piece ships from the workshop that made it.", id: "Setiap barang dikirim dari bengkel yang membuatnya." } as Localized,
    location: "Jepara, Indonesia",
    /** IANA time zone of the shop: shipping dates and tracking times are shown in it */
    timeZone: "Asia/Jakarta",
    /**
     * What the shop makes or sells, as short product terms that also appear on the home page ("teak cutting
     * boards"): Organization `knowsAbout` in JSON-LD, so search engines and AI agents can tell the brand from
     * others with a similar name. Empty leaves the property out.
     */
    knowsAbout: [] as Localized[],
    /** Logo: "text" renders the name in the site font with a small mark; "svg" uses `svgPath` (one path, fill currentColor) */
    logo: { type: "text" as "text" | "svg", svgPath: "", svgViewBox: "0 0 100 20" },
    /**
     * Favicons, app icons and the web manifest. The files live in /public; nothing in src/app is an icon.
     * - `favicon`: one `<link rel="icon">` each, in this order. `media` limits one to a colour scheme, e.g.
     *   "(prefers-color-scheme: dark)"; give every entry a `media` then, or the one without wins in both schemes.
     *   Keep /favicon.ico at the root (browsers and crawlers ask for it unprompted) with a 48×48 image inside:
     *   Google wants a favicon of 48px or a multiple of it at a stable address.
     * - `apple`: `<link rel="apple-touch-icon">`, 180×180, no transparency.
     * - `manifest`: the icons of /manifest.webmanifest (192 and 512; a "maskable" one keeps its drawing inside the
     *   middle 80%), with `themeColor` and `backgroundColor` (the splash screen of an installed app).
     * - `logo`: Organization.logo and the publisher logo of articles in JSON-LD; square, 112px or larger.
     */
    icons: {
      favicon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/icon.png", type: "image/png", sizes: "192x192" },
      ] as { url: string; type?: string; sizes?: string; media?: string }[],
      apple: "/apple-icon.png",
      manifest: [
        { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      ] as { src: string; sizes: string; type: string; purpose: "any" | "maskable" | "monochrome" }[],
      themeColor: "#ffffff",
      backgroundColor: "#ffffff",
      logo: "/android-chrome-512x512.png",
    },
    /** Links in the header's category row, after the categories */
    navLinks: [
      { label: { en: "Makers", id: "Pembuat" } as Localized, href: "/makers" },
      { label: { en: "Journal", id: "Jurnal" } as Localized, href: "/blog" },
    ],
    /**
     * Top-level categories (handles) left out of the header's category row, the footer's "Shop" column, the home
     * cards, the listing filters and llms.txt, e.g. one whose products are sold by quote through a page of your own.
     * The category's own page stays reachable.
     */
    hideCategories: [] as string[],
    /** Footer columns (the "Shop" column lists categories automatically) */
    footerColumns: [
      {
        title: { en: "Help", id: "Bantuan" },
        links: [
          { label: { en: "Shipping", id: "Pengiriman" }, href: "/shipping" },
          { label: { en: "Returns", id: "Pengembalian" }, href: "/returns" },
          // "/track" is the tracking page (medusa-fulfillment-zone-rate); shown only with the plugin, at the
          // language's own address (dictionary footer.trackPath, e.g. /lacak in Indonesian)
          { label: { en: "Track order", id: "Lacak pesanan" }, href: "/track" },
          { label: { en: "Contact", id: "Kontak" }, href: "/contact" },
        ],
      },
      {
        title: { en: "Studio", id: "Studio" },
        links: [
          { label: { en: "About", id: "Tentang" }, href: "/about" },
          { label: { en: "Makers", id: "Pembuat" }, href: "/makers" },
          { label: { en: "Journal", id: "Jurnal" }, href: "/blog" },
          { label: { en: "Privacy", id: "Privasi" }, href: "/privacy" },
          { label: { en: "Terms", id: "Syarat" }, href: "/terms" },
        ],
      },
    ] as { title: Localized; links: { label: Localized; href: string }[] }[],
    /**
     * Legal identity, all optional: Organization JSON-LD (legalName, identifier, address, telephone, contact hours).
     * `identifier` is a registration number (propertyID "NIB", "VAT", "EIN", …); `hours` in the shop's time zone,
     * e.g. { opens: "08:00:00+07:00", closes: "21:00:00+07:00" } (every day unless `days` lists schema.org day names).
     */
    legal: null as null | {
      legalName?: string
      identifier?: { propertyID: string; value: string }
      telephone?: string
      address?: { streetAddress: string; addressLocality: string; addressRegion?: string; postalCode?: string; addressCountry: string }
      hours?: { opens: string; closes: string; days?: string[] }
    },
    /** "Theme Kiln by Haus Kayu" after the copyright line in the footer. Set to false to hide it. */
    credit: true,
  },

  /**
   * Footer layout (the columns themselves are brand.footerColumns).
   * - `brand`: the first column. Default: the logo with the tagline and footerText. With `qr` it shows that image
   *   instead (an SVG or PNG under public/, `size` px square, linked to `href`, a market-relative path, `alt` for
   *   screen readers), then `heading` and `subtitle` under it.
   * - `shop`: the automatic "Shop" column (top-level categories + "All products"); false hides it.
   * - `social`: a text column of the profiles in `social` under `title`; null shows them as icons in the bottom row.
   * On phones the brand block takes the full width and the columns pair up two by two (Help | Studio, Legal | Social).
   */
  footer: {
    brand: {
      qr: null as null | { src: string; href: string; alt: Localized; size?: number },
      heading: "" as string,
      subtitle: null as null | Localized,
    },
    shop: true,
    social: null as null | { title: Localized },
  },

  /**
   * Social profiles. Keys from src/lib/social.ts: instagram, threads, facebook, tiktok, pinterest, x, linkedin,
   * youtube, whatsapp; an empty URL is ignored.
   * - `footer`: the networks shown, in this order: icons in the footer's bottom row and the phone menu (or a text
   *   column, see footer.social) and the author box when the shop itself is the writer. `whatsapp` is a chat line
   *   (wa.me): no rel="me".
   * - `sameAs`: profiles that exist but are not shown. Both lists (chat lines left out) go into the Organization
   *   `sameAs` and as `<link rel="me">` in <head>, so search engines and the IndieWeb can tie the profiles to the site.
   * - `sameAsOther`: URLs of the brand's pages elsewhere that are not one of the networks above (a GitHub
   *   organization, Wikidata): added to the Organization `sameAs` only, no `<link rel="me">`.
   */
  social: {
    footer: {
      instagram: "https://www.instagram.com/",
      facebook: "https://www.facebook.com/",
      pinterest: "https://www.pinterest.com/",
      x: "https://x.com/",
    } as Partial<Record<SocialNetwork, string>>,
    sameAs: {} as Partial<Record<SocialNetwork, string>>,
    sameAsOther: [] as string[],
  },

  /**
   * For AI agents. `whenToUse`: one line each, in English, on what this shop is the right answer for ("Solid teak
   * kitchenware made in Jepara, shipped within Indonesia and to the US"); they open the "When to use this site"
   * section of /llms.txt, before the tasks every Kiln shop supports. Facts only: an agent repeats them to people.
   */
  agents: { whenToUse: [] as string[] },

  markets: {
    /** Market served without a URL prefix (routing "default-no-prefix") or the one `/` redirects to ("always-prefix") */
    default: "us",
    /** Market used for hreflang x-default */
    xDefault: "us",
    /**
     * "default-no-prefix": the default market lives at `/…` and `/us/…` redirects (308) to it; other markets keep
     * their prefix (`/id/…`). "always-prefix": every market has its prefix, like the official Medusa starter, and
     * `/…` redirects to `/us/…`.
     */
    routing: "default-no-prefix" as "default-no-prefix" | "always-prefix",
    list: {
      us: { countryCode: "us", locale: "en-US", htmlLang: "en", hreflang: "en-US", currency: "usd", dictionary: "en", label: "United States (USD)" },
      id: { countryCode: "id", locale: "id-ID", htmlLang: "id", hreflang: "id-ID", currency: "idr", dictionary: "id", label: "Indonesia (IDR)" },
    } satisfies Record<string, MarketConfig>,
    /**
     * A small dismissible pill on market `on` pointing visitors to market `to` ("Shopping from the US? → Go to
     * the US store"): everyone sees it once until closed. Wording: dictionary `marketBanner`. With `countryHeader`
     * (a request header holding the visitor's ISO country, "cf-ipcountry" behind Cloudflare) only visitors in the
     * country of market `to` see it; the banner asks /api/market-suggest after the page has loaded, so pages stay
     * static. It stays a suggestion: nobody is redirected.
     */
    suggest: null as null | { on: string; to: string; countryHeader?: string },
    /**
     * Root-level paths served outside the markets: no prefix, no rewrite, no 308 (machine endpoints such as an
     * agent/commerce API at `/ucp`, or `/buy` links). Paths with a dot (files, feeds, images) already pass through.
     */
    passthrough: [] as string[],
  },

  /**
   * Your own wording on top of the dictionaries (src/lib/i18n/dictionaries.ts), per language, only the keys you
   * change: text: { en: { nav: { search: "Search the shop…" } }, id: { … } }. Keeps the dictionaries untouched,
   * so a theme update never conflicts with your copy.
   */
  text: {} as Partial<Record<"en" | "id", DeepPartial<Dictionary>>>,

  /**
   * Permanent redirects (308) for addresses from before this theme, matched on the path without the market
   * prefix and answered in the same market: { from: "/account/orders/details/:id", to: "/account/orders/:id" }.
   * `:name` matches one segment, `:rest*` the remainder.
   */
  redirects: [] as { from: string; to: string }[],

  /**
   * Photos. `route: true` serves product and article photos from this storefront at
   * /img/{products|blog}/{name}-{width}-{hash}.{avif|webp|jpg}: named after the product handle or article slug,
   * resized and encoded with sharp on the server, cached on disk (IMG_CACHE_DIR) and immutable at the edge; JSON-LD,
   * the sitemap and the share images use the same files. `false`: next/image on the backend's own URLs.
   * `segments`: the URL segment of each kind (products, blog), for shops that keep addresses from before Kiln.
   */
  images: { route: false as boolean, segments: { product: "products", blog: "blog" } },

  /**
   * Colours: a preset from theme.palettes.ts (`neutral`, `ivoryTaupe`, `sageGreen`) or your own object of the same
   * shape (`Palette`; the roles are described there and in docs/customize.md). They become `--k-*` CSS variables.
   */
  colors: palettes.neutral as Palette,

  /** Value props band on the home page: "soft" = a `soft` surface with ink text and `link` icons, "ink" = an ink band with white text */
  valueProps: { tone: "soft" as "soft" | "ink" },

  radius: {
    /** buttons, inputs, chips */
    control: "0.5rem",
    /** photos, cards, tiles, hero */
    media: "0.75rem",
    /** bottom sheets, drawers */
    sheet: "1rem",
  },

  /** Floating surfaces (header, mega menu, cart drawer, quick view, filter sheet, sticky add-to-cart) */
  frost: {
    /** white alpha behind the blur; text on it is ink only */
    alpha: 0.8,
    blur: "14px",
  },

  /**
   * Buttons (shop.com-like). Primary buttons stay solid ink. `style` "glass": secondary/outline buttons, chips,
   * steppers, the "See all" pills, the filter/sort controls and the controls over photos (heart, share, hero
   * buttons, card labels) are translucent blurred pills: a white tint on the page, a stronger one over photos, a
   * dark one for the hero's second button. "solid": the same shapes in plain white with an ink hairline, no
   * backdrop-filter at all. Browsers without backdrop-filter and visitors with prefers-reduced-transparency get
   * the solid look either way. `radius`: buttons, chips and steppers ("9999px" = pill); inputs keep radius.control.
   */
  buttons: { style: "glass" as "glass" | "solid", radius: "9999px" },

  /**
   * Font: Inter variable (Latin, 400–700, optical sizes), self-hosted in src/styles/fonts-files. To use another
   * font edit src/styles/fonts.ts (next/font) and the metric fallbacks in src/styles/globals.css.
   */
  font: { family: "Inter" },

  /** Optional integrations: "auto" probes the backend once at start, "on" / "off" force it */
  features: {
    reviews: "auto" as "auto" | "on" | "off",
    wishlist: "auto" as "auto" | "on" | "off",
    blog: "auto" as "auto" | "on" | "off",
    search: "auto" as "auto" | "on" | "off",
    /** medusa-fulfillment-zone-rate: delivery estimates, the tracking page, shipments in the account */
    tracking: "auto" as "auto" | "on" | "off",
    /** medusa-link-in-bio: the /links pages and the /l/{key} counted links */
    links: "auto" as "auto" | "on" | "off",
    /** medusa-hero-banners: the home hero's slides from the Admin (hero.slides below is the fallback) */
    banners: "auto" as "auto" | "on" | "off",
    /** medusa-image-alt: alt texts of product photos per language (gallery, cards, cart, share image, JSON-LD); off = title + "photo n" */
    imageAlt: "auto" as "auto" | "on" | "off",
    /** medusa-ai-chat: the AI assistant (round button bottom right, chat panel, handover to WhatsApp) */
    aiChat: "auto" as "auto" | "on" | "off",
    /** Smart search: a backend endpoint (searchRewrite.path) that turns a /search query into catalog keywords */
    searchRewrite: "auto" as "auto" | "on" | "off",
  },

  /**
   * Smart search (features.searchRewrite). /search shows its keyword results at once; then it asks the backend
   * endpoint at `path` (GET ?q=&lang=, answer `{ terms: string[], corrected: string | null, no_match: boolean }`)
   * for catalog keywords, searches each of them the same way and streams the extra products in under "Showing
   * results for: …". Any failure or a slow answer leaves the keyword results alone. The endpoint decides how it
   * finds the words (a small model call in Haus Kayu's store); the probe asks it without `q`: a 404 switches the
   * feature off. `timeoutMs` bounds the wait for that answer and is sent along as `wait` (the endpoint may finish a
   * late answer in the background for the next search): `empty` when the keyword search found nothing (the page shows
   * a skeleton and "Looking for similar products…" meanwhile), `withResults` when keyword results are already shown.
   */
  searchRewrite: { path: "/store/search-rewrite", timeoutMs: { empty: 3000, withResults: 1500 } },

  /**
   * Product listings (/store, categories, collections). Filters are computed from the products of the listing
   * (up to `scan` products per listing, fetched once and cached): no search engine needed. Every filter is a plain
   * URL query (?min=20&max=150&opt=Size:Large&attr=material:Oak&maker=studio-lio&rating=4&stock=1&sort=price_asc).
   */
  listing: {
    pageSize: 12,
    /** How many products of a listing are fetched to filter, sort and count; the Store API caps a request at 100 */
    scan: 100,
    filters: {
      price: true,
      /** Product options as filters: "auto" = every option title found, or a list of titles; [] turns them off */
      options: "auto" as "auto" | string[],
      /** product.metadata keys shown as filters (e.g. material, wood, colour), with their labels */
      attributes: [{ key: "material", label: { en: "Material", id: "Bahan" } }] as { key: string; label: Localized }[],
      /** The product's collection as a filter (makers, brands, lines); false hides it */
      collection: { en: "Maker", id: "Pembuat" } as Localized | false,
      /** "4 & up" (needs medusa-reviews-wishlist) */
      rating: 4 as number | false,
      stock: true,
    },
  },

  /**
   * Product page: short promises under the add-to-cart button (shipping, returns, custom work), one line icon each
   * (src/lib/notes.ts lists the icons: check, truck, package, hand, ruler, undo, shield, leaf, trees, gift, clock,
   * sparkles, badge, hammer). A plain text gets the check icon. `[label](href)` in a text becomes a link (a
   * market-relative path gets the market prefix). `metadata: "key"` shows a row only on products whose metadata key
   * is true (e.g. `{ icon: "hand", text: { en: "Handmade", id: "Buatan tangan" }, metadata: "handmade" }`). [] hides
   * the list; the availability row stays.
   */
  /**
   * Breadcrumbs, for every page that has one (listings, product, blog, information, makers, tracking). `visible`: the
   * Home › … › Page trail above the title. Off, the label above the title links up instead (the category on the
   * product page and in an article). `schema`: the BreadcrumbList structured data on the pages that carry it
   * (listings, product, blog), independent of `visible`.
   */
  breadcrumb: { visible: false as boolean, schema: true as boolean },
  /**
   * Title block of the listing pages (store, categories, collections, blog index and categories, search): the h1
   * in the page-title size and its one-line muted description (the category's, collection's or blog category's
   * description) under it, centred like shop.com ("center") or left-aligned ("left"). ds/page-header.tsx.
   */
  pageHeader: { align: "center" as "center" | "left" },
  product: {
    /** The share button over the photo, under the wishlist heart: the system share sheet on phones, a menu (copy link, WhatsApp, Facebook, X, Pinterest, e-mail) elsewhere */
    share: true as boolean,
    notes: [
      { icon: "truck", text: { en: "Free shipping over $120 · [30-day returns](/returns)", id: "Gratis ongkir di atas Rp1.500.000 · [retur 30 hari](/returns)" } },
      { icon: "ruler", text: { en: "Custom sizes available [on request](/contact)", id: "Ukuran custom bisa dipesan [lewat kontak](/contact)" } },
    ] as ProductNote[],
    /**
     * Products sold by quote instead of the cart: metadata `metadata` = true (or "true"), or a category whose handle
     * contains `category`. The product page shows "Request a quote" (dictionary product.requestQuote) with the lowest
     * price as "from"; structured data, llms.txt and the Markdown page say "price on request". `href` per market:
     * where the button goes ("{handle}" = the product handle; absolute URLs open in a new tab); a market without one
     * gets a WhatsApp message to contact.whatsapp (dictionary product.quoteWhatsapp), or the contact page without a
     * number. `fixedSize` per market: a metadata key that lets that market sell the product normally despite the
     * flag. null = every product has a cart.
     */
    quote: null as null | { metadata: string; category: string; href: Record<string, string>; fixedSize: Record<string, string> },
    /**
     * Shipping in the product's structured data (`shippingDetails` on every Offer, for Google's merchant listings),
     * for the markets listed. The price is what checkout charges for one unit of the variant, asked from
     * medusa-fulfillment-zone-rate 0.3.6+ (/store/zone-rate/item-rates), one entry per service. Only services with
     * one price for the whole country are published: a service priced by province has no single true number, and a
     * variant the plugin cannot price gets none. `handlingDays`: working days before dispatch, as on your shipping
     * page; the transit time is the service's estimate. `regions` (optional), per market: the parts of the country
     * you deliver to when that is not all of it, as ISO 3166-2 codes without the country ("NY"; Google reads them for
     * the US, Australia and Japan). Without it the markup says the whole country. null, or without the plugin: no
     * shipping in the markup.
     */
    shippingSchema: null as null | { markets: string[]; handlingDays: { min: number; max: number }; regions?: Record<string, string[]> },
  },

  /** Account: extra navigation items after "Orders" (quotes, subscriptions, …); the page behind each is yours to add */
  account: { links: [] as { label: Localized; href: string }[] },

  /**
   * Home: an optional text banner between the featured products and the value props (made-to-order furniture,
   * wholesale, gift cards). Market-relative hrefs ("/custom") or absolute URLs. null hides it. `image` (4:3, from
   * /public or an allowed host) fills the right half from md; without it the copy takes the whole card.
   */
  home: {
    promo: null as null | { eyebrow?: Localized; title: Localized; body?: Localized; cta: { label: Localized; href: string }; secondary?: { label: Localized; href: string }; image?: { src: string; alt?: Localized } },
  },

  /**
   * Home hero: promo banners (Faire-style). Each slide has a desktop and a phone image (fixed ratios 12:5 and 4:5,
   * so nothing shifts while loading) or none (a dark text panel), a title, an optional subtitle and one call to
   * action. `start` / `end` (ISO dates, optional) schedule a slide. One slide renders as a static banner; several
   * as a slider with dots, swipe, arrow keys and optional autoplay (ms; false = off; never with
   * prefers-reduced-motion). With medusa-hero-banners installed (features.banners) the slides come from the Admin
   * instead (placement `placement`), and `slides` is only the fallback; src/lib/hero.ts is the one place the
   * components read them from. No slides at all: the text hero from the dictionary.
   */
  hero: {
    autoplay: 6000 as number | false,
    placement: "home",
    slides: [
      {
        id: "new-season",
        title: { en: "Objects for the home, made in small batches", id: "Benda rumah yang dibuat dalam jumlah kecil" },
        subtitle: { en: "Tableware, textiles and lighting from independent makers.", id: "Peralatan makan, tekstil, dan pencahayaan dari pembuat independen." },
        cta: { en: "Shop now", id: "Belanja sekarang" },
        href: "/store",
        image: { desktop: "/hero/new-season-wide.jpg", mobile: "/hero/new-season-tall.jpg" },
        alt: { en: "Stoneware plates and a linen napkin on an oak table", id: "Piring stoneware dan serbet linen di meja kayu ek" },
      },
      {
        id: "makers",
        title: { en: "Meet the makers", id: "Kenali pembuatnya" },
        subtitle: { en: "Four workshops, one promise: every piece ships from the bench that made it.", id: "Empat bengkel, satu janji: setiap barang dikirim dari meja kerja pembuatnya." },
        cta: { en: "Meet the makers", id: "Lihat pembuat" },
        href: "/makers",
        image: { desktop: "/hero/makers-wide.jpg", mobile: "/hero/makers-tall.jpg" },
        alt: { en: "A turned oak lamp base on a workbench", id: "Kaki lampu kayu ek bubut di meja kerja" },
      },
      {
        id: "textiles",
        title: { en: "Linen and lambswool for the colder months", id: "Linen dan wol untuk bulan-bulan dingin" },
        subtitle: { en: "Throws and napkins woven in small runs.", id: "Selimut dan serbet yang ditenun dalam jumlah kecil." },
        cta: { en: "Shop textiles", id: "Belanja tekstil" },
        href: "/categories/textiles",
        image: { desktop: "/hero/textiles-wide.jpg", mobile: "/hero/textiles-tall.jpg" },
        alt: { en: "A folded wool throw", id: "Selimut wol terlipat" },
      },
    ] as HeroSlideConfig[],
  },

  /** Blog URL segment when medusa-blog-seo is installed */
  blogPath: "/blog",

  /**
   * medusa-link-in-bio (features.links): the page with this handle is served at /links (and /us/links, …), every
   * other page at /links/{handle}. `path` changes the segment ("link" → /link and /link/{handle}; the /links
   * addresses then redirect to it; also set LINKS_PATH in next.config.js). Give the plugin the same values:
   * `storefront.main_handle` and `storefront.paths: { main: "/link", page: "/link/{handle}" }`.
   */
  linkInBio: { handle: "links", path: "links" },

  /**
   * sitemap.xml: the theme lists the home page, /store, /makers, the information pages (content/pages), products,
   * categories, collections, the blog and the link-in-bio pages by itself. `paths` adds routes of your own layer
   * (`{ path: "/custom", markets: ["id"] }`; without `markets` every market); their hreflang follows the same rule.
   */
  sitemap: { paths: [] as { path: string; markets?: string[] }[] },

  /** Pages that show the "ships worldwide" line etc. are plain config, not secrets */
  contact: { email: "hello@example.com", whatsapp: "" },

  /**
   * Visit statistics with your own Umami server (umami.is, self-hosted), off until both `websiteId` and `host` are
   * filled in. `websiteId`: the id Umami shows for the website; `host`: the address of your Umami server
   * ("https://stats.example.com"); `domains`: optional, your shop's hostname(s), comma-separated: page views are
   * only sent from there (not from localhost or a preview host). `ipHeader`: the request header that holds the
   * visitor's address, passed on to Umami for countries and visitor counts: "cf-connecting-ip" behind Cloudflare;
   * without Cloudflare, the header your own reverse proxy sets (e.g. "x-real-ip"); when the header is missing no
   * address is passed on. The tracker and its events go through this
   * storefront (/api/k/…), so the browser only talks to your own domain. Loaded only when SITE_LIVE is true and
   * silent on checkout, account, order, transfer, review-link and tracking pages. Say so on your privacy page.
   */
  analytics: { umami: { websiteId: "" as string, host: "" as string, domains: "" as string, ipHeader: "cf-connecting-ip" as string } },

  /**
   * The checkout link, off by default: `/checkout-link?products=SKU1:2,SKU2:1&coupon=CODE` puts those products in
   * a new cart, applies the coupon and opens the checkout. It is the "checkout URL" Meta asks for (Facebook and
   * Instagram shops with checkout on your website) and works for any channel that can build such a link. A product
   * id is a variant's SKU or a variant id, the same ids medusa-product-feeds writes into a feed. The market is the
   * one in the address: `/checkout-link` is the default market, `/id/checkout-link` the market `id`.
   *
   * `countryHeader`: a request header with the visitor's ISO country ("cf-ipcountry" behind Cloudflare). When set,
   * the default market's `/checkout-link` sends a visitor from another market's country to that market's
   * `/checkout-link`, parameters included, so one address can be registered for every country. Only this route
   * reads it; no other page redirects by country. Leave it empty unless your proxy sets the header itself (a
   * header a visitor could send would let them pick the market, nothing worse).
   * `rateLimit`: at most `max` requests per `windowSeconds` for one visitor address (`ipHeader`, as in
   * `analytics.umami`); `max: 0` switches it off. Counted per server process.
   */
  checkoutLink: { enabled: false as boolean, countryHeader: "" as string, ipHeader: "cf-connecting-ip" as string, rateLimit: { max: 30, windowSeconds: 60 } },

  /**
   * WebMCP (experimental, off by default): tools an AI agent in the visitor's browser can call on the shop's pages
   * through `document.modelContext`: add_to_cart, get_cart and start_checkout work on the visitor's own cart with
   * the product page's rules. A Chrome origin trial (M149 to M166, ends 25 May 2027), not a web standard: see
   * README "WebMCP". A browser without the API downloads nothing extra.
   * `catalogBase`: where a UCP catalogue API answers POST {base}/catalog/search and {base}/catalog/lookup (e.g.
   * "/ucp/v1"); with it search_catalog and get_product are registered too, without it they are not.
   * The origin trial token is not set here: `WEBMCP_ORIGIN_TRIAL_TOKEN` in the environment (read at run time, sent
   * as the `Origin-Trial` response header on pages).
   */
  webmcp: { enabled: false as boolean, catalogBase: "" as string },
}

export type ThemeConfig = typeof config
export default config
