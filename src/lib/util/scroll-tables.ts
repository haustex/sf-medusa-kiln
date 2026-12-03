/**
 * Tables in article and page HTML sit in `<div class="blog-table">`, which scrolls sideways on phones
 * (styles/blog.css). A scrolling box must be reachable by keyboard (axe scrollable-region-focusable, WCAG 2.1.1):
 * this makes each wrapper a focusable, named region.
 */
export const focusableTables = (html: string, label: string) =>
  html.replace(/<div class="blog-table">/g, `<div class="blog-table" tabindex="0" role="region" aria-label="${label.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}">`)
