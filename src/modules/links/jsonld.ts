import type { LinksPage } from "@lib/data/links"
import { linksPath } from "@lib/data/links"
import { webPageSchema } from "@lib/seo/webpage"
import { getSiteOrigin } from "@lib/util/site"

/** WebPage + BreadcrumbList of a link-in-bio page, with the title and description of its metadata */
export async function linksJsonLd(countryCode: string, page: LinksPage) {
  const origin = await getSiteOrigin()
  return webPageSchema({ origin, countryCode, path: linksPath(page.handle), name: page.seo_title || page.title, description: page.seo_description || page.bio })
}
