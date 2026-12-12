// node --test scripts/test/   (Node 22.18+ reads the .ts file directly; it has no imports)
import assert from "node:assert/strict"
import { test } from "node:test"

import { cleanCoupon, cleanOrigin, parseProducts, rateLimit, resetRateLimit, trackingQuery } from "../../src/lib/checkout-link.ts"

test("parseProducts reads id:quantity pairs", () => {
  assert.deepEqual(parseProducts("HK0001:3,HK0002:1"), [{ id: "HK0001", quantity: 3 }, { id: "HK0002", quantity: 1 }])
  // the way Meta sends it, decoded by URLSearchParams
  assert.deepEqual(parseProducts(new URLSearchParams("products=12345%3A3%2C23456%3A1").get("products")), [{ id: "12345", quantity: 3 }, { id: "23456", quantity: 1 }])
  assert.deepEqual(parseProducts(" variant_01ABC : 2 "), [{ id: "variant_01ABC", quantity: 2 }])
})

test("parseProducts skips what it cannot read", () => {
  assert.deepEqual(parseProducts(null), [])
  assert.deepEqual(parseProducts(""), [])
  assert.deepEqual(parseProducts("HK0001,:2,HK0002:x,HK0003:0,HK0004:-1,HK0005:1.5,HK0006:2"), [{ id: "HK0006", quantity: 2 }])
  assert.deepEqual(parseProducts(`${"S".repeat(101)}:1`), [])
})

test("parseProducts adds duplicates up and caps quantity and entries", () => {
  assert.deepEqual(parseProducts("A:2,A:3"), [{ id: "A", quantity: 5 }])
  assert.deepEqual(parseProducts("A:60,A:60,B:9999"), [{ id: "A", quantity: 99 }, { id: "B", quantity: 99 }])
  const many = Array.from({ length: 80 }, (_, i) => `S${i}:1`).join(",")
  assert.equal(parseProducts(many).length, 50)
  // an id may hold a colon; the quantity is what follows the last one
  assert.deepEqual(parseProducts("a:b:2"), [{ id: "a:b", quantity: 2 }])
})

test("coupon, origin and tracking parameters", () => {
  assert.equal(cleanCoupon(" SUMMER20 "), "SUMMER20")
  assert.equal(cleanCoupon(""), null)
  assert.equal(cleanCoupon("x".repeat(65)), null)
  assert.equal(cleanOrigin("Instagram"), "instagram")
  assert.equal(cleanOrigin("meta_shops"), "meta_shops")
  assert.equal(cleanOrigin("<script>"), null)
  assert.equal(trackingQuery(new URLSearchParams("products=A:1&coupon=X&utm_source=ig&fbclid=abc&cart_origin=instagram&other=1")), "utm_source=ig&fbclid=abc&cart_origin=instagram")
  assert.equal(trackingQuery(new URLSearchParams("products=A:1")), "")
})

test("rateLimit lets `max` requests through per window", () => {
  resetRateLimit()
  const t = 1_000_000
  for (let i = 0; i < 3; i++) assert.equal(rateLimit("1.2.3.4", 3, 60, t + i), 0)
  assert.equal(rateLimit("1.2.3.4", 3, 60, t + 10), 60)
  assert.equal(rateLimit("5.6.7.8", 3, 60, t + 10), 0)
  assert.equal(rateLimit("1.2.3.4", 3, 60, t + 60_001), 0)
  assert.equal(rateLimit("1.2.3.4", 0, 60, t), 0)
})
