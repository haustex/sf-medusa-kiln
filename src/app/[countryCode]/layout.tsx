import { Metadata, Viewport } from "next"
import { notFound } from "next/navigation"

import config from "@theme"
import { getBaseURL } from "@lib/util/env"
import { brandShareImage, ogBase } from "@lib/og/share"
import { MARKET_CODES, getMarket, isMarketCode } from "@lib/util/market"
import { SITE_LIVE } from "@lib/util/site-live"
import { analyticsExclude } from "@modules/analytics/exclude"
import Metricool from "@modules/analytics/metricool"
import { inter } from "styles/fonts"
import "styles/globals.css"
import { sameAsUrls } from "@lib/social"

export const viewport: Viewport = {
  themeColor: config.colors.background,
}

export async function generateMetadata(props: { params: Promise<{ countryCode: string }> }): Promise<Metadata> {
  const { countryCode } = await props.params
  const cc = isMarketCode(countryCode) ? countryCode : config.markets.default
  return {
    metadataBase: new URL(getBaseURL()),
    title: { template: `%s | ${config.brand.titleSuffix}`, default: config.brand.name },
    manifest: "/manifest.webmanifest",
    icons: { icon: config.brand.icons.favicon, apple: [{ url: config.brand.icons.apple, sizes: "180x180" }] },
    ...(SITE_LIVE ? {} : { robots: { index: false, follow: false } }),
    openGraph: { ...ogBase(cc), type: "website", images: [brandShareImage(getBaseURL().replace(/\/$/, ""), cc)] },
    twitter: { card: "summary_large_image" },
  }
}

export function generateStaticParams() {
  return MARKET_CODES.map((countryCode) => ({ countryCode }))
}

/** theme.config.ts colours/radii/frost as CSS variables on <html>; src/styles/theme.css maps them onto HeroUI. */
const themeVars = {
  "--k-white": config.colors.background,
  "--k-ink": config.colors.ink,
  "--k-ink-hover": config.colors.inkHover,
  "--k-muted": config.colors.muted,
  "--k-border": config.colors.border,
  "--k-control": config.colors.control,
  "--k-soft": config.colors.soft,
  "--k-soft-hover": config.colors.softHover,
  "--k-decor": config.colors.decor,
  "--k-link": config.colors.link,
  "--k-link-hover": config.colors.linkHover,
  "--k-deep": config.colors.deep,
  "--k-eyebrow": config.colors.eyebrow,
  ...Object.fromEntries(Object.entries(config.colors.brand).map(([step, value]) => [`--k-brand-${step}`, value])),
  "--radius": config.radius.control,
  "--field-radius": config.radius.control,
  "--k-radius-media": config.radius.media,
  "--k-radius-sheet": config.radius.sheet,
  "--k-frost-alpha": String(config.frost.alpha),
  "--k-card-icon": config.cardIconColor === "dark" ? config.colors.ink : config.colors.background,
  "--k-card-icon-alt": config.cardIconColor === "dark" ? config.colors.background : config.colors.ink,
  "--k-frost-blur": config.frost.blur,
  "--k-radius-button": config.buttons.radius,
} as React.CSSProperties

/**
 * Root layout. It lives under [countryCode] so `<html lang>` follows the market without making every page dynamic.
 */
export default async function RootLayout(props: { children: React.ReactNode; params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  if (!isMarketCode(countryCode)) {
    notFound()
  }
  const market = getMarket(countryCode)

  return (
    <html lang={market.htmlLang} data-theme="light" data-buttons={config.buttons.style} className={inter.variable} style={themeVars}>
      <head>
        {/* the brand's profiles (theme.config.ts social, chat lines left out): rel="me" ties them to the site */}
        {sameAsUrls().map((href) => (
          <link key={href} rel="me" href={href} />
        ))}
      </head>
      <body className="bg-background text-foreground antialiased">
        <main className="relative">{props.children}</main>
        {SITE_LIVE && config.analytics.metricool && <Metricool hash={config.analytics.metricool} exclude={analyticsExclude()} />}
      </body>
    </html>
  )
}
