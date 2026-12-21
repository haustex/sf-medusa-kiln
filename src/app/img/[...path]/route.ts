import sharp, { type Sharp } from "sharp"
import { mkdir, readFile, readdir, rename, stat, unlink, utimes, writeFile } from "node:fs/promises"
import path from "node:path"
import config from "@theme"

import { type ImageEntry, imageIndexComplete, locateFile, resolveImage, sourceUrl } from "@lib/data/image-lookup"
import { IMAGE_FORMATS, IMAGE_WIDTHS, imageUrl, parseImagePath, type ImageFormat } from "@lib/util/image-url"

/**
 * GET /img/{products|blog}/{name}-{width}-{hash}.{avif|webp|jpg} (lib/util/image-url.ts): a photo from the backend's
 * files, resized to `width` (never enlarged), EXIF rotation applied, metadata stripped, Content-Type matching the
 * extension. Immutable: the hash changes with the file.
 *   renamed product/article (old slug in the URL)  -> 301 to the current name
 *   old URL /img/{avif|webp|jpeg}/{width}/{file}   -> 301 to the clean URL (404 when no page uses the file any more)
 * Only files the index knows as product/article photos (lib/data/image-lookup.ts); no remote URLs (not an open proxy).
 * A photo that could not be looked up (product/article list unreadable), fetched or encoded right now -> 503, no-store, Retry-After (never a cached
 * 404), and one line in the server log: URL, width, format, reason.
 * Off with theme.config.ts `images.route: false` (everything 404s; nothing links here then).
 */
export const dynamic = "force-dynamic"

sharp.concurrency(1)
sharp.cache({ memory: 64, items: 20 })

const MAX_INPUT = 25 * 1024 * 1024
const SAFE = /^[A-Za-z0-9._-]+$/

const ENCODE: Record<ImageFormat, (s: Sharp) => Sharp> = {
  avif: (s) => s.avif({ quality: 50, effort: 4 }),
  webp: (s) => s.webp({ quality: 72, effort: 4 }),
  jpeg: (s) => s.jpeg({ quality: 75, mozjpeg: true, progressive: true }),
}

/**
 * Encoded images on the server's disk: an edge miss never re-encodes (AVIF takes seconds). Point IMG_CACHE_DIR at a
 * persistent volume so a deploy does not empty it. IMG_CACHE_MAX_MB (default 1500, 0 = no limit) caps the folder:
 * past it the least recently used files go until it is at 90%.
 */
const CACHE_DIR = process.env.IMG_CACHE_DIR || "/tmp/kiln-img"
const CACHE_MAX = Math.max(0, Number(process.env.IMG_CACHE_MAX_MB ?? 1500) || 0) * 1024 * 1024
const TOUCH_AFTER = 60 * 60 * 1000
const PRUNE_EVERY = 50
const RETRY_AFTER = 10

function headers(format: ImageFormat, length: number) {
  return {
    "Content-Type": `image/${format}`,
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cloudflare-CDN-Cache-Control": "max-age=31536000, immutable",
    "Cache-Tag": "img",
    "Content-Length": String(length),
  }
}

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60", "Cache-Tag": "img" } })
const moved = (location: string) => new Response(null, { status: 301, headers: { Location: location, "Cache-Control": "public, max-age=86400", "Cache-Tag": "img" } })
const unavailable = () => new Response("Image temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Cloudflare-CDN-Cache-Control": "no-store", "Retry-After": String(RETRY_AFTER) } })

/** The photo is not in the index, but the index is missing part of the catalogue: not a 404 */
function indexUnavailable(parts: string[]) {
  console.error(`[img] failed /img/${parts.join("/")}: not in the image index, which is incomplete (product or article list unreadable)`)
  return unavailable()
}

/** A hit marks the file as used (mtime), at most once an hour per file: the order prune() deletes by */
async function readCached(file: string): Promise<Buffer | null> {
  const hit = await readFile(file).catch(() => null)
  if (!hit) return null
  if (CACHE_MAX) {
    const now = Date.now()
    stat(file)
      .then((s) => (now - s.mtimeMs > TOUCH_AFTER ? utimes(file, new Date(now), new Date(now)) : undefined))
      .catch(() => {})
  }
  return hit
}

let writes = 0
let pruning = false

/** Keeps the folder under CACHE_MAX: least recently used first, down to 90%. Runs after the first write and every PRUNE_EVERY-th. */
async function prune(): Promise<void> {
  if (!CACHE_MAX || pruning) return
  pruning = true
  try {
    const now = Date.now()
    const files: { file: string; size: number; used: number }[] = []
    for (const name of await readdir(CACHE_DIR)) {
      const file = path.join(CACHE_DIR, name)
      const s = await stat(file).catch(() => null)
      if (!s?.isFile()) continue
      // a .tmp left behind by a killed process
      if (name.endsWith(".tmp")) {
        if (now - s.mtimeMs > TOUCH_AFTER) await unlink(file).catch(() => {})
        continue
      }
      files.push({ file, size: s.size, used: s.mtimeMs })
    }
    let total = files.reduce((n, f) => n + f.size, 0)
    if (total <= CACHE_MAX) return
    const before = total
    let removed = 0
    for (const f of files.sort((a, b) => a.used - b.used)) {
      if (total <= CACHE_MAX * 0.9) break
      if (await unlink(f.file).then(() => true, () => false)) {
        total -= f.size
        removed += 1
      }
    }
    console.log(`[img] cache ${Math.round(before / 1048576)} MB over the ${Math.round(CACHE_MAX / 1048576)} MB limit: removed ${removed} least recently used files, now ${Math.round(total / 1048576)} MB`)
  } catch {
    // no folder yet, or not readable: nothing to prune
  } finally {
    pruning = false
  }
}

/** Throws with a reason for the log when the source cannot be fetched or encoded */
async function encode(entry: ImageEntry, format: ImageFormat, w: number): Promise<Buffer> {
  const cached = path.join(CACHE_DIR, `${format}-${w}-${entry.file.replaceAll("/", "__")}`)
  const hit = await readCached(cached)
  if (hit) return hit
  const source = sourceUrl(entry)
  const upstream = await fetch(source, { cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch((e) => {
    throw new Error(`source ${source}: ${e instanceof Error ? e.message : String(e)}`)
  })
  if (!upstream.ok) throw new Error(`source ${source}: HTTP ${upstream.status}`)
  if (Number(upstream.headers.get("content-length") ?? 0) > MAX_INPUT) throw new Error(`source ${source}: larger than ${MAX_INPUT} bytes`)
  const input = Buffer.from(await upstream.arrayBuffer())
  if (input.length > MAX_INPUT) throw new Error(`source ${source}: larger than ${MAX_INPUT} bytes`)
  const out = await ENCODE[format](sharp(input, { limitInputPixels: 50_000_000, failOn: "error" }).rotate().resize({ width: w, withoutEnlargement: true }))
    .toBuffer()
    .catch((e) => {
      throw new Error(`encode (${input.length} bytes from ${source}): ${e instanceof Error ? e.message : String(e)}`)
    })
  await mkdir(CACHE_DIR, { recursive: true })
    .then(() => writeFile(`${cached}.tmp`, out))
    .then(() => rename(`${cached}.tmp`, cached))
    .then(() => {
      if (writes++ % PRUNE_EVERY === 0) void prune()
    })
    .catch(() => {})
  return out
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!config.images.route) return notFound()
  const parts = (await params).path

  // clean URL
  if (parts.length === 2) {
    const p = parseImagePath(parts[0], parts[1])
    if (!p) return notFound()
    const found = await resolveImage(p.kind, p.name, p.hash)
    if (!found) return imageIndexComplete() ? notFound() : indexUnavailable(parts)
    if (!found.exact) return moved(imageUrl(found.entry, p.format, p.width))
    try {
      const out = await encode(found.entry, p.format, p.width)
      return new Response(new Uint8Array(out), { headers: headers(p.format, out.length) })
    } catch (e) {
      console.error(`[img] failed /img/${parts.join("/")} width=${p.width} format=${p.format}: ${e instanceof Error ? e.message : String(e)}`)
      return unavailable()
    }
  }

  // old URL: /img/{format}/{width}/{file}
  if (parts.length === 3) {
    const [format, width, file] = parts
    const w = Number(width)
    if (!IMAGE_FORMATS.includes(format as ImageFormat) || !(IMAGE_WIDTHS as readonly number[]).includes(w)) return notFound()
    if (!SAFE.test(file) || file === "." || file === "..") return notFound()
    const entry = await locateFile(file)
    if (!entry) return imageIndexComplete() ? notFound() : indexUnavailable(parts)
    return moved(imageUrl(entry, format as ImageFormat, w))
  }

  return notFound()
}
