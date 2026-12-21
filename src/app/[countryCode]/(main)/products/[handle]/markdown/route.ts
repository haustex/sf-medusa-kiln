import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { formatEstimate, shippingEstimates } from "@lib/data/shipping-rates"
import { fill, getDictionary } from "@lib/i18n/dictionaries"
import { markdownNotFound, markdownResponse } from "@lib/markdown/respond"
import { getMarket, marketUrl } from "@lib/util/market"
import { PRODUCT_CARD_FIELDS } from "@lib/util/product-card"
import { renderProductMarkdown } from "@lib/util/product-markdown"
import { getRequestOrigin } from "@lib/util/site"
import { meta } from "@modules/products/pdp/product-details"
import config from "@theme"

const FIELDS = `${PRODUCT_CARD_FIELDS},*collection,+subtitle,+material,+weight,+length,+width,+height,+variants.sku`

/** Served for `/products/{handle}.md` and for the page URL with `Accept: text/markdown` (rewrites in next.config.js) */
export async function GET(request: Request, { params }: { params: Promise<{ countryCode: string; handle: string }> }) {
  const { countryCode, handle } = await params
  const region = await getRegion(countryCode)
  const product = region
    ? await listProducts({ countryCode, queryParams: { handle, fields: FIELDS } })
        .then(({ response }) => response.products[0])
        .catch(() => undefined)
    : undefined
  const origin = getRequestOrigin(request)
  if (!region || !product) return markdownNotFound(origin)

  const market = getMarket(countryCode)
  const lang = market.dictionary
  const t = getDictionary(countryCode).product
  const estimates = await shippingEstimates(countryCode)
  const estimateLine = estimates.length
    ? fill(t.deliveryAfter, { range: new Intl.ListFormat(market.locale, { type: "disjunction" }).format(estimates.map((e) => (estimates.length > 1 ? `${e.name} ${formatEstimate(e.estimate, countryCode)}` : formatEstimate(e.estimate, countryCode)))) })
    : null
  const location = meta(product, "origin", lang) ?? (typeof product.collection?.metadata?.location === "string" ? product.collection.metadata.location : null) ?? config.brand.location
  return markdownResponse(renderProductMarkdown({ product, currency: region.currency_code, origin, countryCode, lang, t, estimateLine, location }), { canonical: marketUrl(origin, countryCode, `/products/${product.handle}`) })
}
