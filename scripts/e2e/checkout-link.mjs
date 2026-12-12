// End-to-end check of /checkout-link against a LOCAL backend (it creates carts, a promotion and changes stock; never
// point it at a shop with real orders). Needs theme.config.ts `checkoutLink: { enabled: true, countryHeader:
// "cf-ipcountry" }` while it runs, and the seeded demo catalog.
//   node scripts/e2e/checkout-link.mjs
// STOREFRONT (http://localhost:9720), MEDUSA_BACKEND_URL (http://127.0.0.1:9710), MEDUSA_ADMIN_EMAIL / _PASSWORD,
// OTHER_MARKET (a prefixed market, default "id"), RATE_MAX (the configured rateLimit.max, default 30),
// QUOTE_METADATA (the key of theme.config.ts `product.quote.metadata`, when that is configured: adds the check that
// a product sold by quote stays out of the cart).
import assert from "node:assert/strict"

const SF = (process.env.STOREFRONT || "http://localhost:9720").replace(/\/$/, "")
const BASE = (process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9710").replace(/\/$/, "")
const OTHER = process.env.OTHER_MARKET || "id"
const RATE_MAX = parseInt(process.env.RATE_MAX || "30", 10)
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`refusing to run against ${BASE}: local backends only`)

const login = await fetch(`${BASE}/auth/user/emailpass`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: process.env.MEDUSA_ADMIN_EMAIL || "admin@kiln.test", password: process.env.MEDUSA_ADMIN_PASSWORD || "kiln-dev-password" }) })
if (!login.ok) throw new Error(`admin login failed: ${login.status}`)
const { token } = await login.json()
const admin = async (path, init = {}) => {
  const r = await fetch(BASE + path, { ...init, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" } })
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`)
  return r.json()
}

// ---- test data: two variants in stock, one sold out, one promotion
const { variants } = await admin("/admin/product-variants?limit=50&fields=id,sku,title,manage_inventory,product_id,product.title,product.status,inventory_items.inventory_item_id")
const usable = variants.filter((v) => v.sku && v.product?.status === "published" && v.manage_inventory && v.inventory_items?.length === 1)
// one variant each of three different products
const [a, b, soldOut] = usable.filter((v, i) => usable.findIndex((x) => x.product_id === v.product_id) === i)
assert.ok(soldOut, "the catalog needs three published products with a SKU and managed stock")
const itemId = soldOut.inventory_items[0].inventory_item_id
const { inventory_item } = await admin(`/admin/inventory-items/${itemId}?fields=id,*location_levels`)
const levels = inventory_item.location_levels.map((l) => ({ location_id: l.location_id, stocked_quantity: l.stocked_quantity }))
const setStock = (quantity) => Promise.all(levels.map((l) => admin(`/admin/inventory-items/${itemId}/location-levels/${l.location_id}`, { method: "POST", body: JSON.stringify({ stocked_quantity: quantity ?? l.stocked_quantity }) })))
const CODE = "LINKTEST10"
const existing = (await admin(`/admin/promotions?code=${CODE}&fields=id`)).promotions
const promoId = existing[0]?.id ?? (await admin("/admin/promotions", { method: "POST", body: JSON.stringify({ code: CODE, type: "standard", status: "active", is_automatic: false, application_method: { type: "percentage", target_type: "order", value: 10, allocation: "across" } }) })).promotion.id

// ---- a browser-like visitor: follows nothing by itself, keeps cookies
function visitor() {
  const jar = new Map()
  return {
    async get(path, headers = {}) {
      const res = await fetch(SF + path, { redirect: "manual", headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...headers } })
      for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(";")
        const at = pair.indexOf("=")
        jar.set(pair.slice(0, at), pair.slice(at + 1))
      }
      const location = res.headers.get("location")
      return { status: res.status, location: location ? location.replace(/^https?:\/\/[^/]+/, "") : null, headers: res.headers, text: () => res.text() }
    },
    cartId: () => jar.get("_medusa_cart_id"),
  }
}
// carts are read the way the storefront reads them: Store API with the publishable key
const { api_keys } = await admin("/admin/api-keys?type=publishable&limit=1")
const cartOf = async (id) => {
  const r = await fetch(`${BASE}/store/carts/${id}?fields=id,region.currency_code,metadata,*items,*promotions`, { headers: { "x-publishable-api-key": api_keys[0].token } })
  if (!r.ok) throw new Error(`cart ${id}: ${r.status}`)
  return (await r.json()).cart
}
const link = (products, extra = "") => `/checkout-link?products=${encodeURIComponent(products)}${extra}`
let n = 0
const step = async (name, fn) => {
  await fn()
  console.log(`ok ${++n} - ${name}`)
}

try {
  await setStock(0)

  await step("no products: to the cart, nothing created", async () => {
    const v = visitor()
    const r = await v.get("/checkout-link?utm_source=ig")
    assert.equal(r.status, 302)
    assert.equal(r.location, "/cart?utm_source=ig")
    assert.equal(v.cartId(), undefined)
    assert.match(r.headers.get("cache-control") ?? "", /no-store/)
    assert.match(r.headers.get("x-robots-tag") ?? "", /noindex/)
    assert.equal((await v.get("/checkout-link?products=broken")).location, "/cart")
  })

  await step("two products, encoded the way Meta sends them: cart filled, to the checkout, tracking passed on", async () => {
    const v = visitor()
    const r = await v.get(link(`${a.sku}:2,${b.sku}:1`, "&cart_origin=instagram&fbclid=abc&utm_source=ig&x=1"))
    assert.equal(r.status, 302)
    assert.equal(r.location, "/checkout?utm_source=ig&fbclid=abc&cart_origin=instagram")
    const cart = await cartOf(v.cartId())
    assert.deepEqual(cart.items.map((i) => [i.variant_id, i.quantity]).sort(), [[a.id, 2], [b.id, 1]].sort())
    assert.equal(cart.metadata.source, "checkout-link")
    assert.equal(cart.metadata.cart_origin, "instagram")
    const page = await v.get(r.location)
    assert.equal(page.status, 200)
  })

  await step("a variant id works like a SKU", async () => {
    const v = visitor()
    const r = await v.get(link(`${a.id}:1`))
    assert.equal(r.location, "/checkout")
    assert.deepEqual((await cartOf(v.cartId())).items.map((i) => i.variant_id), [a.id])
  })

  await step("the visitor's cart is replaced, the old one is left alone", async () => {
    const v = visitor()
    await v.get(link(`${a.sku}:3`))
    const first = v.cartId()
    await v.get(link(`${b.sku}:1`))
    assert.notEqual(v.cartId(), first)
    assert.deepEqual((await cartOf(v.cartId())).items.map((i) => [i.variant_id, i.quantity]), [[b.id, 1]])
    assert.deepEqual((await cartOf(first)).items.map((i) => [i.variant_id, i.quantity]), [[a.id, 3]])
  })

  await step("unknown and sold-out products: the rest is added, the cart page names them", async () => {
    const v = visitor()
    const r = await v.get(link(`${a.sku}:1,NO-SUCH-SKU:1,${soldOut.sku}:1`))
    assert.equal(r.location, "/cart")
    const cart = await cartOf(v.cartId())
    assert.deepEqual(cart.items.map((i) => i.variant_id), [a.id])
    const notice = cart.metadata.kiln_checkout_link_notice
    assert.equal(notice.items[0], "NO-SUCH-SKU")
    assert.ok(notice.items[1].startsWith(soldOut.product.title), `sold-out item named by its title: ${notice.items[1]}`)
    const html = await (await v.get("/cart")).text()
    assert.match(html, /data-testid="cart-link-items-notice"/)
    assert.ok(html.includes("NO-SUCH-SKU"))
  })

  if (process.env.QUOTE_METADATA) {
    await step("a product sold by quote is not put in a cart", async () => {
      const { variant } = await admin(`/admin/product-variants?id=${b.id}&fields=id,product_id,product.metadata`).then((r) => ({ variant: r.variants[0] }))
      const before = variant.product.metadata ?? {}
      const setMeta = (metadata) => admin(`/admin/products/${variant.product_id}`, { method: "POST", body: JSON.stringify({ metadata }) })
      await setMeta({ ...before, [process.env.QUOTE_METADATA]: true })
      try {
        const v = visitor()
        const r = await v.get(link(`${a.sku}:1,${b.sku}:1`))
        assert.equal(r.location, "/cart")
        const cart = await cartOf(v.cartId())
        assert.deepEqual(cart.items.map((i) => i.variant_id), [a.id])
        assert.ok(cart.metadata.kiln_checkout_link_notice.items[0].startsWith(b.product.title))
      } finally {
        await setMeta({ ...before, [process.env.QUOTE_METADATA]: null })
      }
    })
  }

  await step("nothing can be added: an empty cart with the notice", async () => {
    const v = visitor()
    const r = await v.get(link("NO-SUCH-SKU:1"))
    assert.equal(r.location, "/cart")
    assert.equal((await cartOf(v.cartId())).items.length, 0)
    assert.match(await (await v.get("/cart")).text(), /data-testid="cart-link-items-notice"/)
  })

  await step("a valid coupon is applied", async () => {
    const v = visitor()
    const r = await v.get(link(`${a.sku}:1`, `&coupon=${CODE}`))
    assert.equal(r.location, "/checkout")
    assert.deepEqual((await cartOf(v.cartId())).promotions.map((p) => p.code), [CODE])
  })

  await step("a refused coupon: products stay, the cart page says so", async () => {
    const v = visitor()
    const r = await v.get(link(`${a.sku}:1`, "&coupon=NOPE-NOT-A-CODE"))
    assert.equal(r.location, "/cart")
    const cart = await cartOf(v.cartId())
    assert.equal(cart.items.length, 1)
    assert.equal(cart.metadata.kiln_checkout_link_notice.coupon, "NOPE-NOT-A-CODE")
    const html = await (await v.get("/cart")).text()
    assert.match(html, /data-testid="cart-link-coupon-notice"/)
    assert.ok(html.includes("NOPE-NOT-A-CODE"))
  })

  await step(`the other market (/${OTHER}): its own region and addresses`, async () => {
    const v = visitor()
    const r = await v.get(`/${OTHER}${link(`${a.sku}:1`)}`)
    assert.equal(r.location, `/${OTHER}/checkout`)
    const cart = await cartOf(v.cartId())
    const { regions } = await admin("/admin/regions?fields=id,currency_code,countries.iso_2")
    assert.equal(cart.region.currency_code, regions.find((x) => x.countries.some((c) => c.iso_2 === OTHER)).currency_code)
  })

  await step("country header: only the unprefixed address passes a visitor of another market on", async () => {
    const v = visitor()
    const q = link(`${a.sku}:2,${b.sku}:1`, "&coupon=X&cart_origin=facebook")
    const r = await v.get(q, { "cf-ipcountry": OTHER.toUpperCase() })
    assert.equal(r.status, 302)
    assert.equal(r.location, `/${OTHER}${q}`)
    assert.equal(v.cartId(), undefined)
    assert.equal((await v.get(link(`${a.sku}:1`), { "cf-ipcountry": "DE" })).location, "/checkout")
    assert.equal((await v.get(`/${OTHER}${link(`${a.sku}:1`)}`, { "cf-ipcountry": "US" })).location, `/${OTHER}/checkout`)
    // no other page looks at the header
    assert.equal((await v.get("/cart", { "cf-ipcountry": OTHER.toUpperCase() })).status, 200)
  })

  await step(`rate limit: request ${RATE_MAX + 1} of one address within the window is refused`, async () => {
    const v = visitor()
    const ip = `203.0.113.${Math.floor(Math.random() * 250) + 1}`
    let last
    for (let i = 0; i < RATE_MAX; i++) last = await v.get(link("NO-SUCH-SKU:1"), { "cf-connecting-ip": ip })
    assert.equal(last.status, 302)
    const over = await v.get(link("NO-SUCH-SKU:1"), { "cf-connecting-ip": ip })
    assert.equal(over.status, 429)
    assert.ok(parseInt(over.headers.get("retry-after"), 10) > 0)
    assert.equal((await v.get(link("NO-SUCH-SKU:1"), { "cf-connecting-ip": "203.0.113.251" })).status, 302)
  })

  console.log(`\n${n} checks passed`)
} finally {
  await setStock(null)
  await admin(`/admin/promotions/${promoId}`, { method: "DELETE" }).catch(() => undefined)
}
