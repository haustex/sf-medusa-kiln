"use client"

import { useEffect } from "react"

import { dismissRemovedItems } from "@lib/data/cart"

/**
 * "Some items are no longer available": shown once on the cart page after the backend took lines of products no
 * longer for sale out of the cart, then cleared (it stays visible until the page is left). Also used for what the
 * checkout link could not add or apply (cart-notice.ts linkNotice).
 */
export default function RemovedNotice({ titles, message, testId = "cart-removed-notice" }: { titles: string[]; message: string; testId?: string }) {
  useEffect(() => {
    void dismissRemovedItems().catch(() => undefined)
  }, [])
  return (
    <div role="status" className="rounded-media border border-control p-stack-md text-sm" data-testid={testId}>
      <p className="font-medium">{message}</p>
      {titles.length > 0 && <p className="mt-stack-xs text-muted">{titles.join(", ")}</p>}
    </div>
  )
}
