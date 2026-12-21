// node --test scripts/test/   (Node 22.18+ reads the .ts file directly; it has no imports)
import assert from "node:assert/strict"
import { test } from "node:test"

import { decodeEntities, htmlToMarkdown } from "../../src/lib/markdown/html-to-markdown.ts"

test("headings, paragraphs and inline marks", () => {
  assert.equal(htmlToMarkdown("<h2>Care</h2><p>Wash by <strong>hand</strong>, <em>never</em> soak.</p><p>Dry it &amp; oil it.</p>"), "## Care\n\nWash by **hand**, *never* soak.\n\nDry it & oil it.")
  assert.equal(htmlToMarkdown("<p>line one<br>line two</p>"), "line one\nline two")
  assert.equal(htmlToMarkdown("<p>use <code>teak oil</code></p><hr><p>end</p>"), "use `teak oil`\n\n---\n\nend")
})

test("links go through the link function; anchors and scripts keep only their text", () => {
  const link = (h) => (h.startsWith("/") ? `https://shop.test/us${h}` : h)
  assert.equal(htmlToMarkdown('<p>See <a href="/products/bowl">the bowl</a> or <a href="https://example.com/a?b=1&amp;c=2">this</a>.</p>', link), "See [the bowl](https://shop.test/us/products/bowl) or [this](https://example.com/a?b=1&c=2).")
  assert.equal(htmlToMarkdown('<p><a href="#top">Top</a> <a href="javascript:alert(1)">x</a></p>'), "Top x")
  assert.equal(htmlToMarkdown("<p>a</p><script>alert('<p>no</p>')</script><style>p{}</style><p>b</p>"), "a\n\nb")
  assert.equal(htmlToMarkdown('<figure><img src="/a.jpg" alt="A [teak] bowl"><figcaption>Bowl</figcaption></figure>', link), "![A teak bowl](https://shop.test/us/a.jpg)\n\nBowl")
})

test("lists, nested lists and quotes", () => {
  assert.equal(htmlToMarkdown("<p>Sizes:</p><ul><li>Small</li><li>Large<ul><li>40 cm</li></ul></li></ul><p>after</p>"), "Sizes:\n\n- Small\n- Large\n  - 40 cm\n\nafter")
  assert.equal(htmlToMarkdown("<ol><li><p>Measure</p></li><li><p>Order</p></li></ol>"), "1. Measure\n2. Order")
  assert.equal(htmlToMarkdown("<blockquote><p>Teak lasts.</p><p>Really.</p></blockquote>"), "> Teak lasts.\n\n> Really.")
})

test("tables", () => {
  const html = "<table><thead><tr><th>Type</th><th>Use</th></tr></thead><tbody><tr><td><p>Chair</p></td><td>Sitting | resting</td></tr><tr><td>Table</td></tr></tbody></table>"
  assert.equal(htmlToMarkdown(html), "| Type | Use |\n| --- | --- |\n| Chair | Sitting \\| resting |\n| Table |  |")
})

test("entities", () => {
  assert.equal(decodeEntities("6&quot; &times; 3&#8243; &#x2014; &nbsp;ok &unknown;"), '6" × 3″ —  ok &unknown;')
})
