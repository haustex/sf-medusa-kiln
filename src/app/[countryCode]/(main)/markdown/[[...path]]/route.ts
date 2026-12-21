import { renderMarkdownPage } from "@lib/markdown/pages"
import { markdownNotFound, markdownResponse } from "@lib/markdown/respond"
import { getRequestOrigin } from "@lib/util/site"

/**
 * The Markdown twins of the home page, listings, makers and blog (src/lib/markdown/pages.ts): `/index.md`,
 * `/store.md`, `/categories/{handle}.md`, `/blog/{slug}.md` …, or the page URL with `Accept: text/markdown`. Both
 * arrive here through the rewrites in next.config.js; anything that is not such a page answers 404 as Markdown.
 */
export async function GET(request: Request, { params }: { params: Promise<{ countryCode: string; path?: string[] }> }) {
  const { countryCode, path = [] } = await params
  const origin = getRequestOrigin(request)
  const page = await renderMarkdownPage(origin, countryCode.toLowerCase(), path).catch(() => null)
  return page ? markdownResponse(page.body, { canonical: page.canonical }) : markdownNotFound(origin)
}
