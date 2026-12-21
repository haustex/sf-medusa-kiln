import { SITE_LIVE } from "@lib/util/site-live"

/**
 * Responses of the Markdown twins (`{page}.md`, or the page URL with `Accept: text/markdown`; rewrites in
 * next.config.js). `Vary: Accept` because the page URL answers in two formats; Cloudflare ignores Vary, so the
 * Markdown is never kept at the edge, or a browser asking for the same URL could get it instead of the HTML page.
 * `Link: rel="canonical"` names the HTML page, so a search engine that finds the `.md` address indexes the page.
 */
const BASE_HEADERS = {
  "Content-Type": "text/markdown; charset=utf-8",
  Vary: "Accept",
  "Cloudflare-CDN-Cache-Control": "no-store",
}

export function markdownResponse(body: string, opts: { canonical: string; sMaxAge?: number }) {
  return new Response(body.endsWith("\n") ? body : `${body}\n`, {
    headers: {
      ...BASE_HEADERS,
      "Cache-Control": `public, max-age=0, s-maxage=${opts.sMaxAge ?? 60}, stale-while-revalidate=600`,
      Link: `<${opts.canonical}>; rel="canonical"`,
    },
  })
}

/**
 * 404 as Markdown, in English: what happened and where to go on (an agent that asked for Markdown cannot use the
 * HTML error page). llms.txt is only named once the site is live (it is 404 before).
 */
export function markdownNotFound(origin: string) {
  const lines = [
    "# Not found",
    "",
    "There is no page at this address. It may have moved, or the product or article is no longer available.",
    "",
    `- [Home page](${origin}/index.md)`,
    `- [All products](${origin}/store.md)`,
    ...(SITE_LIVE ? [`- [Site map for AI agents](${origin}/llms.txt)`] : []),
    `- [Sitemap](${origin}/sitemap.xml)`,
    "",
  ]
  return new Response(lines.join("\n"), { status: 404, headers: { ...BASE_HEADERS, "Cache-Control": "no-store" } })
}
