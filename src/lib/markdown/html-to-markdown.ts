/**
 * HTML to Markdown for the Markdown twins of the pages (src/lib/markdown/pages.ts): the article bodies of
 * medusa-blog-seo arrive as HTML blocks. Covers what an editor produces (headings, paragraphs, lists, links, bold,
 * italic, code, quotes, tables, images); anything else keeps its text and loses its tag. No imports, so
 * `node --test` reads this file directly (scripts/test/html-to-markdown.test.mjs).
 */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", times: "×", deg: "°", copy: "©", reg: "®", trade: "™" }

export const decodeEntities = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole
    }
    return ENTITIES[e.toLowerCase()] ?? whole
  })

const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag)
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? "") : null
}

const BLOCKS = new Set(["p", "div", "section", "article", "header", "footer", "figure", "figcaption", "ul", "ol", "li", "blockquote", "pre", "table", "thead", "tbody", "tr", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "details", "summary", "dl", "dt", "dd"])
const SKIPPED = new Set(["script", "style", "svg", "noscript", "template", "iframe", "button", "form"])

/**
 * `link` turns an href or src into the address to print (make it absolute, add the market prefix); the default
 * keeps it as written.
 */
export function htmlToMarkdown(html: string, link: (href: string) => string = (h) => h): string {
  const lines: string[] = []
  const lists: { ordered: boolean; n: number }[] = []
  const anchors: { href: string | null; at: number }[] = []
  let buf = ""
  let heading = 0
  let quote = 0
  let pre = false
  let skip = 0
  let marker: string | null = null
  let listStart = false
  let table: string[][] | null = null
  let row: string[] | null = null

  const flush = () => {
    const text = pre ? buf.replace(/^\n+|\s+$/g, "") : buf.replace(/[ \t]*\n[ \t]*/g, "\n").trim()
    buf = ""
    if (!text) return
    let body = text
    if (heading) body = `${"#".repeat(heading)} ${text.replace(/\n/g, " ")}`
    if (pre) body = `\`\`\`\n${text}\n\`\`\``
    const inList = lists.length > 0
    if (inList) {
      const indent = "  ".repeat(lists.length - 1)
      const first = marker ?? "  "
      const rest = " ".repeat(first.length)
      marker = null
      body = body.split("\n").map((l, i) => `${indent}${i === 0 ? first : rest}${l}`).join("\n")
    }
    if (quote) body = body.split("\n").map((l) => `> ${l}`).join("\n")
    const tight = inList && !listStart
    listStart = false
    if (!tight && lines.length && lines[lines.length - 1] !== "") lines.push("")
    lines.push(body)
  }

  for (const token of html.split(/(<!--[\s\S]*?-->|<[^>]+>)/)) {
    if (!token) continue
    if (token[0] !== "<" || !/^<\/?[a-z!]/i.test(token)) {
      if (skip) continue
      buf += pre ? decodeEntities(token) : decodeEntities(token).replace(/\s+/g, " ")
      continue
    }
    if (token.startsWith("<!--")) continue
    const closing = token[1] === "/"
    const name = (/^<\/?([a-z0-9]+)/i.exec(token)?.[1] ?? "").toLowerCase()
    if (SKIPPED.has(name)) {
      skip = Math.max(0, skip + (closing ? -1 : token.endsWith("/>") ? 0 : 1))
      continue
    }
    if (skip) continue

    // table cells collect inline text; block tags inside a cell become a space
    if (table) {
      if (name === "tr") {
        if (closing) {
          if (row) table.push(row)
          row = null
        } else row = []
        buf = ""
        continue
      }
      if (name === "td" || name === "th") {
        if (closing) row?.push(buf.replace(/\s+/g, " ").trim().replace(/\|/g, "\\|"))
        buf = ""
        continue
      }
      if (name === "table" && closing) {
        const rows = table.filter((r) => r.length)
        table = null
        buf = ""
        if (rows.length) {
          const width = Math.max(...rows.map((r) => r.length))
          const line = (r: string[]) => `| ${Array.from({ length: width }, (_, i) => r[i] ?? "").join(" | ")} |`
          if (lines.length && lines[lines.length - 1] !== "") lines.push("")
          lines.push(line(rows[0]), `| ${Array.from({ length: width }, () => "---").join(" | ")} |`, ...rows.slice(1).map(line))
        }
        continue
      }
      if (BLOCKS.has(name) || name === "br") {
        buf += " "
        continue
      }
    }

    if (name === "br") {
      buf += "\n"
      continue
    }
    if (name === "img") {
      const src = attr(token, "src")
      if (src) buf += `![${(attr(token, "alt") ?? "").replace(/[\[\]]/g, "")}](${link(src)})`
      continue
    }
    if (name === "a") {
      if (!closing) anchors.push({ href: attr(token, "href"), at: buf.length })
      else {
        const a = anchors.pop()
        if (a) {
          const text = buf.slice(a.at).trim()
          const usable = a.href && !/^(javascript|data):/i.test(a.href) && !a.href.startsWith("#")
          buf = buf.slice(0, a.at) + (text && usable ? `[${text}](${link(a.href as string)})` : text)
        }
      }
      continue
    }
    if (name === "strong" || name === "b") {
      buf += "**"
      continue
    }
    if (name === "em" || name === "i") {
      buf += "*"
      continue
    }
    if (name === "code" && !pre) {
      buf += "`"
      continue
    }
    if (!BLOCKS.has(name)) continue

    flush()
    if (name === "hr") {
      if (lines.length && lines[lines.length - 1] !== "") lines.push("")
      lines.push("---")
    } else if (/^h[1-6]$/.test(name)) heading = closing ? 0 : Number(name[1])
    else if (name === "ul" || name === "ol") {
      if (closing) {
        lists.pop()
        marker = null
      } else {
        if (!lists.length) listStart = true
        lists.push({ ordered: name === "ol", n: 0 })
      }
    } else if (name === "li") {
      const list = lists[lists.length - 1]
      if (!closing && list) {
        list.n += 1
        marker = list.ordered ? `${list.n}. ` : "- "
      }
    } else if (name === "blockquote") quote = Math.max(0, quote + (closing ? -1 : 1))
    else if (name === "pre") pre = !closing
    else if (name === "table" && !closing) table = []
  }
  flush()
  // emphasis markers that ended up around nothing ("****")
  return lines
    .join("\n")
    .replace(/\*\*\s*\*\*/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}
