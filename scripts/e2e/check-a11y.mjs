#!/usr/bin/env node
// Accessibility check with axe-core. Opens a set of pages of a running storefront in every market on a phone (390px)
// and a desktop (1280px) viewport, runs axe (WCAG 2.x A/AA rules by default) and fails on any violation, printing the
// rule, its impact and the first elements. Pages: home, first category, first product, /about, /contact, /link, blog
// index and first article. Pages that answer 404 (feature off) are skipped. Third-party iframes are not audited.
// Playwright: `pnpm exec playwright install chromium` once, or CHROME_PATH.
//
//   node scripts/e2e/check-a11y.mjs http://localhost:9720 [--prefixes ,us] [--paths /,/about] [--viewports phone,desktop]
//        [--tags wcag2a,wcag2aa,wcag21a,wcag21aa,wcag22aa] [--disable rule-id,rule-id] [--json report.json]
import fs from "node:fs"
import { createRequire } from "node:module"
import { chromium } from "playwright"

const AXE_PATH = createRequire(import.meta.url).resolve("axe-core/axe.min.js")
const args = process.argv.slice(2)
const base = (args.find((a) => !a.startsWith("--")) || "").replace(/\/$/, "")
if (!base) { console.error("usage: check-a11y.mjs <base-url> [options]"); process.exit(2) }
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def }
const PREFIXES = opt("prefixes", ",us").split(",").map((p) => (p && !p.startsWith("/") ? `/${p}` : p))
const PATHS = opt("paths", "") ? opt("paths").split(",") : null
const TAGS = opt("tags", "wcag2a,wcag2aa,wcag21a,wcag21aa,wcag22aa").split(",")
const DISABLED = opt("disable", "") ? opt("disable").split(",") : []
const JSON_OUT = opt("json", "")
const ALL_VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1280, height: 900 } },
}
const VIEWPORTS = opt("viewports", "phone,desktop").split(",").filter((v) => ALL_VIEWPORTS[v])

const fetchHtml = async (path) => {
  const r = await fetch(base + path, { redirect: "follow" }).catch(() => null)
  return r && r.ok ? await r.text() : ""
}
const firstHref = (html, re) => { const m = html.match(re); return m ? m[1] : null }

/** The pages of one market, discovered from its home, store and blog pages (same set as check-overflow, no cart) */
async function discover(prefix) {
  if (PATHS) return PATHS.map((p) => ({ type: p === "/" ? "home" : p.replace(/^\//, ""), path: prefix + (p === "/" ? "" : p) || "/" }))
  const home = await fetchHtml(prefix || "/")
  const store = await fetchHtml(`${prefix}/store`)
  const blog = await fetchHtml(`${prefix}/blog`)
  const esc = prefix.replace(/\//g, "\\/")
  const pages = [
    { type: "home", path: prefix || "/" },
    { type: "category", path: firstHref(home + store, new RegExp(`href="(${esc}\\/categories\\/[^"?#]+)"`)) },
    { type: "product", path: firstHref(store + home, new RegExp(`href="(${esc}\\/products\\/[^"?#]+)"`)) },
    { type: "about", path: `${prefix}/about` },
    { type: "contact", path: `${prefix}/contact` },
    { type: "link", path: `${prefix}/link` },
    { type: "blog", path: `${prefix}/blog` },
    { type: "article", path: firstHref(blog, new RegExp(`href="(${esc}\\/blog\\/(?!kategori\\/|category\\/|page\\/|feed)[^"?#]+)"`)) },
  ]
  return pages.filter((p) => p.path)
}

const RUN = async ({ tags, disabled }) => {
  const rules = Object.fromEntries(disabled.map((id) => [id, { enabled: false }]))
  const r = await window.axe.run(document, { runOnly: { type: "tag", values: tags }, rules, resultTypes: ["violations"], iframes: false })
  return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, count: v.nodes.length, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(" "), summary: (n.failureSummary || "").split("\n").slice(1, 3).join("; ").trim() })) }))
}

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] })
const results = []
for (const prefix of PREFIXES) {
  const pages = await discover(prefix)
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ ...ALL_VIEWPORTS[vp], locale: prefix ? "en-US" : "id-ID" })
    const page = await context.newPage()
    page.setDefaultNavigationTimeout(60000)
    for (const p of pages) {
      const res = await page.goto(base + p.path, { waitUntil: "load" }).catch(() => null)
      const status = res ? res.status() : 0
      if (status === 404 || status === 0) { results.push({ market: prefix || "/", viewport: vp, type: p.type, path: p.path, status, skipped: true }); continue }
      // lazy sections and images render before the audit
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(400)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(200)
      await page.addScriptTag({ path: AXE_PATH })
      const violations = await page.evaluate(RUN, { tags: TAGS, disabled: DISABLED })
      results.push({ market: prefix || "/", viewport: vp, type: p.type, path: p.path, status, url: page.url(), violations })
    }
    await context.close()
  }
}
await browser.close()

const audited = results.filter((r) => !r.skipped)
const fails = audited.filter((r) => r.violations.length)
const types = [...new Set(results.map((r) => r.type))]
const pad = (s, n) => String(s).padEnd(n)
console.log(`base ${base} | axe tags ${TAGS.join(",")}${DISABLED.length ? ` | disabled ${DISABLED.join(",")}` : ""} | viewports ${VIEWPORTS.join("/")} | markets ${PREFIXES.map((p) => p || "/").join(", ")} | ${audited.length} page loads`)
console.log()
console.log(pad("type", 10) + PREFIXES.map((p) => pad(p || "/", 8)).join("") + "rules violated")
for (const t of types) {
  const row = results.filter((r) => r.type === t)
  const cells = PREFIXES.map((p) => { const rs = row.filter((r) => r.market === (p || "/")); if (!rs.length) return pad("-", 8); if (rs.every((r) => r.skipped)) return pad("skip", 8); const bad = rs.filter((r) => !r.skipped && r.violations.length).length; return pad(bad ? `FAIL ${bad}` : "ok", 8) })
  const ids = [...new Set(row.filter((r) => !r.skipped).flatMap((r) => r.violations.map((v) => v.id)))]
  console.log(pad(t, 10) + cells.join("") + ids.join(", "))
}
if (fails.length) {
  console.log(`\n${fails.length} failing page load(s):`)
  for (const f of fails) {
    console.log(`- ${f.viewport} ${f.path}`)
    for (const v of f.violations) { console.log(`    ${v.id} (${v.impact}) ×${v.count}: ${v.help}`); for (const n of v.nodes) console.log(`      ${n.target}${n.summary ? ` | ${n.summary}` : ""}`) }
  }
}
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ base, tags: TAGS, disabled: DISABLED, results }, null, 2))
if (!audited.length) { console.error("no page could be audited"); process.exit(2) }
process.exit(fails.length ? 1 : 0)
