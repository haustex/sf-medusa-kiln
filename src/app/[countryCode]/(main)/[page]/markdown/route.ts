import { getPageText } from "@lib/content/pages"
import { markdownNotFound, markdownResponse } from "@lib/markdown/respond"
import { isMarketCode, marketUrl } from "@lib/util/market"
import { getRequestOrigin } from "@lib/util/site"

/**
 * An information page as Markdown (placeholders filled, links with the market prefix): `/shipping.md`,
 * `/us/returns.md`, or the page URL with `Accept: text/markdown` (rewrites in next.config.js). Read by AI agents
 * and by medusa-ai-chat's `get_policy` tool (knowledge.pages in the plugin options).
 */
export async function GET(request: Request, { params }: { params: Promise<{ countryCode: string; page: string }> }) {
  const { countryCode, page: slug } = await params
  const origin = getRequestOrigin(request)
  const page = isMarketCode(countryCode) ? await getPageText(countryCode, slug) : null
  if (!page) return markdownNotFound(origin)
  const head = `# ${page.title}\n\n${page.description ? `${page.description}\n\n` : ""}`
  return markdownResponse(`${head}${page.markdown}\n`, { canonical: marketUrl(origin, countryCode, `/${slug}`), sMaxAge: 300 })
}
