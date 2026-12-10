import { getDictionary } from "@lib/i18n/dictionaries"
import { breadcrumbList } from "@lib/seo/jsonld"
import { websiteSchema } from "@lib/seo/organization"
import { getMarket, marketUrl } from "@lib/util/market"

type WebPageInput = {
  origin: string
  countryCode: string
  /** Market-less path of the page, e.g. "/shipping" */
  path: string
  name: string
  description?: string | null
  /** Crumbs between Home and the page itself (market-less paths) */
  parents?: { name: string; path: string }[]
  /** `@id` of the thing the page is about, when it is listed next to it (a maker's Organization) */
  mainEntityId?: string
}

/**
 * WebPage + BreadcrumbList for a page with no richer type of its own (policies, makers, link-in-bio, …): part of the
 * market's WebSite, in the market's language, with the same trail as the visible breadcrumb (Home › … › page).
 */
export function webPageSchema({ origin, countryCode, path, name, description, parents = [], mainEntityId }: WebPageInput) {
  const url = marketUrl(origin, countryCode, path)
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name,
      ...(description ? { description } : {}),
      inLanguage: getMarket(countryCode).locale,
      isPartOf: { "@id": websiteSchema(origin, countryCode)["@id"] },
      ...(mainEntityId ? { mainEntity: { "@id": mainEntityId } } : {}),
    },
    breadcrumbList([
      { name: getDictionary(countryCode).product.home, url: marketUrl(origin, countryCode, "/") },
      ...parents.map((p) => ({ name: p.name, url: marketUrl(origin, countryCode, p.path) })),
      { name, url },
    ]),
  ]
}
