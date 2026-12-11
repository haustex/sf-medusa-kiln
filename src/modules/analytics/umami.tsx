import config from "@theme"

/**
 * Umami page views (theme.config.ts `analytics.umami`), served from your own domain: the tracker comes from
 * /api/k/s.js and posts to /api/k/api/send, two route handlers that pass everything on to your Umami server, so no
 * third-party host appears in the page (ad blockers leave it alone, no extra DNS/TLS for the visitor). The script
 * is a plain `defer` script: it never blocks rendering and sends the first page view once the page has loaded,
 * then one per client-side navigation. No cookies.
 *
 * The small inline function runs before every event: nothing is sent from the per-visitor pages in `exclude`
 * (checkout, account, order, transfer, review link, tracking: their URLs carry ids or tokens), and such a URL is
 * not passed on as the referrer of the next page either.
 */
export const STATS_PATH = "/api/k"

const guard = (exclude: string[]) =>
  `window.__ks=function(t,p){var x=${JSON.stringify(exclude)},h=function(u){try{var n=new URL(u,location.href).pathname}catch(e){return false}return x.some(function(s){return n===s||n.indexOf(s+"/")===0})};if(!p||h(p.url||location.href))return null;if(p.referrer&&p.referrer.charAt(0)==="/"&&h(p.referrer))p.referrer="";return p}`

export default function Umami({ exclude }: { exclude: string[] }) {
  const { websiteId, domains } = config.analytics.umami
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: guard(exclude) }} />
      <script defer src={`${STATS_PATH}/s.js`} data-website-id={websiteId} data-before-send="__ks" {...(domains ? { "data-domains": domains } : {})} />
    </>
  )
}
