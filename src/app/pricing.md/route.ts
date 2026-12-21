import { pricingMd } from "@lib/llms"
import { getRequestOrigin } from "@lib/util/site"
import { SITE_LIVE } from "@lib/util/site-live"

export const dynamic = "force-dynamic"

/** /pricing.md: prices per market as Markdown, see pricingMd in src/lib/llms.ts. 404 before launch, like llms.txt. */
export async function GET(request: Request) {
  if (!SITE_LIVE) return new Response("", { status: 404 })
  return new Response(await pricingMd(getRequestOrigin(request)), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
