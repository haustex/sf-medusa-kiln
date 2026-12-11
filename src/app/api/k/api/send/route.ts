import config from "@theme"

/**
 * Collect endpoint of the first-party Umami proxy (see modules/analytics/umami.tsx): the tracker posts here, this
 * passes the event on to `${host}/api/send`.
 *
 * The request to Umami comes from this server, so Umami would see the server's address (and, behind Cloudflare,
 * the server's country) for every visitor. The visitor's own address is therefore put into the payload (`ip`,
 * which Umami accepts for exactly this purpose and then uses for the session hash and the location lookup), and
 * the visitor's User-Agent is passed on for the browser/device columns and the bot filter.
 *
 * The address is read from one header only, `analytics.umami.ipHeader` (default `cf-connecting-ip`, which
 * Cloudflare sets itself and a visitor cannot forge). There is no fallback to X-Forwarded-For: its first entry is
 * whatever the client sent. When the header is missing no `ip` is sent at all (an `ip` in the browser's payload is
 * always dropped), and Umami falls back to what it sees itself.
 *
 * Only events for the configured website id are passed on, so this is not an open relay to the Umami server.
 */
const MAX_BYTES = 48_000
const clientIp = (req: Request, header: string) => (header ? req.headers.get(header)?.split(",")[0].trim() || "" : "")
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } })

export async function POST(req: Request) {
  const { websiteId, host, ipHeader } = config.analytics.umami
  if (!websiteId || !host) return new Response(null, { status: 404 })

  const text = await req.text()
  if (text.length > MAX_BYTES) return json({ error: "payload too large" }, 413)
  let body: { type?: string; payload?: Record<string, unknown> }
  try {
    body = JSON.parse(text)
  } catch {
    return json({ error: "invalid json" }, 400)
  }
  if (!body || typeof body !== "object" || !body.payload || typeof body.payload !== "object" || body.payload.website !== websiteId) return json({ error: "unknown website" }, 400)

  const ip = clientIp(req, ipHeader)
  if (ip) body.payload.ip = ip
  else delete body.payload.ip
  const cache = req.headers.get("x-umami-cache")
  try {
    const res = await fetch(`${host.replace(/\/$/, "")}/api/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": req.headers.get("user-agent") || "", ...(cache ? { "x-umami-cache": cache } : {}) },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
    return new Response(await res.text(), { status: res.status, headers: { "Content-Type": res.headers.get("content-type") || "application/json", "Cache-Control": "no-store" } })
  } catch {
    return json({ error: "upstream unreachable" }, 502)
  }
}
