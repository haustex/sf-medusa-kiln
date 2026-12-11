import config from "@theme"

/**
 * The Umami tracker script under a neutral first-party name (see modules/analytics/umami.tsx). Fetched from the
 * Umami server at most once a day; browsers and the CDN keep it for a day as well.
 */
export async function GET() {
  const { websiteId, host } = config.analytics.umami
  if (!websiteId || !host) return new Response(null, { status: 404 })
  try {
    const res = await fetch(`${host.replace(/\/$/, "")}/script.js`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) })
    if (!res.ok) return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } })
    return new Response(await res.text(), {
      headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=86400", "X-Robots-Tag": "noindex" },
    })
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } })
  }
}
