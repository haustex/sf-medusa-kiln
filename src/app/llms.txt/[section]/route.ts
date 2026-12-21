import { llmsSection } from "@lib/llms"
import { getRequestOrigin } from "@lib/util/site"
import { SITE_LIVE } from "@lib/util/site-live"

export const dynamic = "force-dynamic"

/** /store/llms.txt and /blog/llms.txt (rewrites in next.config.js): see llmsSection in src/lib/llms.ts */
export async function GET(request: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  const body = SITE_LIVE ? await llmsSection(getRequestOrigin(request), section) : null
  if (body === null) return new Response("", { status: 404 })
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
