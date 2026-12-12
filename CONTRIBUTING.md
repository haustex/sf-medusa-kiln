# Developing Kiln

Two processes on this machine, both bound to the loopback interface only:

| What | Folder | Port | Log / pid |
| --- | --- | --- | --- |
| Medusa backend (dev store, demo data) | `~/themes/kiln-backend` (not in git) | `127.0.0.1:9710` | `.state/server.log`, `.state/server.pid` |
| Storefront (`next dev`) | `~/themes/kiln` | `127.0.0.1:9720` | `.trash/dev.log`, `.trash/dev.pid` |

The backend reads its environment from `~/themes/kiln-backend/.env` (Postgres `rw-spike-pg` on `127.0.0.1:55436`,
database `kiln_dev`). Every medusa command goes through `scripts/guard.mjs`, which refuses anything that is not
the spike database / ports 9700+ (the same machine runs the production store). Admin login: `admin@kiln.test` /
`kiln-dev-password` (admin UI only when started with `KILN_ADMIN=1`; the admin API is always on).

Node tools are in `~/.local/lib/node/bin`; every command below starts by putting them on `PATH`.

## Start

Backend:

```bash
export PATH=~/.local/lib/node/bin:$PATH
cd ~/themes/kiln-backend && set -a && . ./.env && set +a && mkdir -p .state && \
  (setsid node scripts/guard.mjs ./node_modules/.bin/medusa develop > .state/server.log 2>&1 & echo $! > .state/server.pid)
```

Storefront:

```bash
export PATH=~/.local/lib/node/bin:$PATH
cd ~/themes/kiln && mkdir -p .trash && (setsid pnpm dev > .trash/dev.log 2>&1 & echo $! > .trash/dev.pid)
```

`setsid` puts each server in its own process group, so the stop commands can kill the whole tree (pnpm → sh →
next → next-server) with one signal. The backend takes ~20 s to come up, the storefront ~10 s.

## Check

```bash
curl -s -o /dev/null -w "backend %{http_code}\n" http://127.0.0.1:9710/health
curl -s -o /dev/null -w "storefront %{http_code}\n" http://127.0.0.1:9720/
```

Both should print 200. Open the store at <http://127.0.0.1:9720/> (also <http://localhost:9720/>).

## Stop

```bash
kill -- -$(cat ~/themes/kiln-backend/.state/server.pid)
kill -- -$(cat ~/themes/kiln/.trash/dev.pid)
```

If a pid file is stale, find the processes with `pgrep -af "medusa develop|next dev"` (ignore the hauskayu ones) and
`kill -- -<pgid>` using the PGID from `ps -o pid,pgid,cmd -p <pid>`.

## Restart the storefront with a clean fetch cache

`next dev` keeps a Data Cache on disk; after changing products in the backend, move it aside before starting:

```bash
kill -- -$(cat ~/themes/kiln/.trash/dev.pid); sleep 3
mv ~/themes/kiln/.next/dev/cache/fetch-cache ~/themes/kiln/.trash/fetch-cache-$(date +%s)
```

then run the storefront start command again.

## Demo content

The catalogue comes from `seed/seed-kiln.ts` (see its header). Two more generators:

```bash
export PATH=~/.local/lib/node/bin:$PATH
cd ~/themes/kiln
node seed/demo-hero.mjs    # hero banners → public/hero (theme.config.ts hero.slides)
node seed/seed-blog.mjs    # 4 demo articles + 1 author into medusa-blog-seo via the Admin API (needs the backend up)
```

`seed-blog.mjs` reads `MEDUSA_BACKEND_URL`, `MEDUSA_ADMIN_EMAIL`, `MEDUSA_ADMIN_PASSWORD` (defaults: the dev backend above)
and skips articles that already exist.

## Payments

The dev backend (`~/themes/kiln-backend`) registers Medusa's `pp_system_default` ("Pay later (test)": no payment,
the order is created), `medusa-payment-manual-transfer` and `medusa-payment-doit` (both in `medusa-config.ts`,
off with `KILN_PLUGINS=none`; secrets `MANUAL_TRANSFER_SECRET`, `MANUAL_TRANSFER_PROXY_SECRET`, `DOIT_ENCRYPTION_KEY`
in its `.env`, the proxy secret also in the storefront `.env`). `node seed/enable-payments.mjs` enables the two on
the regions and creates demo bank accounts. Bank transfer is testable end to end (order → `/transfer/…` page →
proof upload); doit.id has no sandbox key here, so checkout only shows its "not available" state until credentials
are entered in Admin → Settings → doit.id. `medusa-fulfillment-zone-rate` is registered too (demo rates in
`~/themes/kiln-backend/shipping.config.ts`, `ZONE_RATE_PROXY_SECRET` in both `.env` files); `node
seed/enable-shipping.mjs` links the provider, creates the calculated options and gives the demo variants a parcel
size. A shipment for an order comes from the Admin API (`POST /admin/zone-rate/shipments {order_id}`, then
`…/shipments/:id/status`), the tracking page is `/track/{number}` (`/id/lacak/{number}`). Review-request e-mails:
the dev backend's local notification provider also takes the `email` channel, so `POST
/admin/review-requests/schedule {order_id, send_now: true}` (Admin API) prints the e-mail payload with `review_url`
(`/review/{token}`) and `unsubscribe_url` in `.state/server.log`; the storefront's opt-out page is
`/review/unsubscribe/{id}` with the id of that link. Stripe is wired in and switches on with keys:

1. Backend: put `STRIPE_API_KEY=sk_test_…` (and `STRIPE_WEBHOOK_SECRET` once a webhook points at
   `/hooks/payment/stripe_stripe`) in `~/themes/kiln-backend/.env`, restart it, then enable the provider on the
   region in Admin → Settings → Regions (start the backend with `KILN_ADMIN=1` for the UI).
2. Storefront: `NEXT_PUBLIC_STRIPE_KEY=pk_test_…` in `.env`, restart.

Checkout then shows "Card" with Stripe's Payment Element (card, wallets and any redirect method enabled in the
Stripe dashboard); redirect methods come back through `/api/payment-return`. Test card: 4242 4242 4242 4242.

End to end, scripted (`scripts/e2e/checkout-stripe.mjs`, header has every option): adds a product, fills the
address, picks a delivery option, fills the test card in the Payment Element, places the order, then reads the
order's payment from the Admin API. With `--provider dev` it runs the same flow on "Pay later" (no keys needed).

```bash
export PATH=~/.local/lib/node/bin:$PATH
cd ~/themes/kiln && MEDUSA_ADMIN_EMAIL=admin@kiln.test MEDUSA_ADMIN_PASSWORD=kiln-dev-password \
  PUPPETEER_DIR=<folder with puppeteer in node_modules> node scripts/e2e/checkout-stripe.mjs            # Stripe
cd ~/themes/kiln && MEDUSA_ADMIN_EMAIL=admin@kiln.test MEDUSA_ADMIN_PASSWORD=kiln-dev-password \
  PUPPETEER_DIR=<folder with puppeteer in node_modules> node scripts/e2e/checkout-stripe.mjs --provider dev
```

With the admin credentials the script enables the provider on the region itself when it is missing. More cases:
`--card 4000002500003155 --expect 3ds` (3-D Secure challenge, confirmed through Stripe's test button),
`--card 4000000000000002 --expect decline` (the error message shows, nothing is placed), `KILN_E2E_MARKET=id` (the
other market, IDR), `KILN_URL=https://…` (a hosted storefront; on failure the script prints what Stripe.js was given,
without key values). All four passed on 12 Nov 2026 locally and on 13 Nov 2026 against the hosted demo
(kiln.hauskayu.com on Vercel, backend on a VPS), payments captured and the Stripe webhook answered 200.
The Place order click is paced like a finger (move, pause, press, pause, release): with focus still inside Stripe's
frame, headless Chrome drops an instantaneous click. `KILN_E2E_DEBUG_CLICK=1` logs that click phase by phase.
Without a system Chrome, run it through whatever launcher sets `PUPPETEER_CACHE_DIR` (and `LD_LIBRARY_PATH`)
for that puppeteer install: `<launcher> node ~/themes/kiln/scripts/e2e/checkout-stripe.mjs …`.

The checkout link (`/checkout-link`, README "Checkout link"): `pnpm test` covers reading the parameters and the rate
limit; `node scripts/e2e/checkout-link.mjs` runs the route end to end (products, variant ids, cart replaced, sold-out
and unknown products, coupons, the second market, the country header, the rate limit). It creates carts and a
promotion and changes stock, so it only runs against a local backend, with `checkoutLink: { enabled: true,
countryHeader: "cf-ipcountry", … }` set in `theme.config.ts` while it runs.

## Optional integrations off

Reviews, wishlist, blog and Meilisearch search are optional: the theme probes one store route of each
(`src/lib/features.ts`) and a 404 switches the feature off — no nav/footer link, no hearts, no reviews block,
`/blog` and `/wishlist` 404, `/api/reviews` and `/api/wishlist` 404, search falls back to Medusa's own. Two ways
to test that mode:

1. Force it in the storefront: `KILN_FEATURE_REVIEWS=off KILN_FEATURE_WISHLIST=off KILN_FEATURE_BLOG=off
   KILN_FEATURE_SEARCH=off pnpm dev` (the same variables with `on` force the opposite; `theme.config.ts`
   `features` has the defaults, `auto`).
2. The real thing: start the dev backend with `KILN_PLUGINS=none` (medusa-config.ts then loads no plugin) and the
   storefront with a clean fetch cache (above). The probes are cached per server process, so restart the storefront
   after switching the backend.

Expected in both: home without the journal band, header/footer without "Journal" and the wishlist icon, product
cards without hearts, PDP without rating/reviews, account nav without "Reviews" (`/account/reviews` 404 when
signed in), `/blog`, `/blog/<slug>`, `/blog/feed.xml`, `/wishlist` 404, `/search?q=` still answering, no
console errors.

## Lighthouse

`docs/lighthouse.md`: production build, standalone server on 9721, the HTTP/2 proxy from `scripts/lighthouse` on
9722, then `scripts/lighthouse/run.sh <url> <name>`. Read the calibration note there before comparing numbers
from this machine with PageSpeed Insights.

## Checks before a commit

```bash
export PATH=~/.local/lib/node/bin:$PATH
cd ~/themes/kiln && pnpm exec tsc --noEmit && pnpm exec eslint src
```
