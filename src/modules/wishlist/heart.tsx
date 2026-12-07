"use client"

import { cn } from "@heroui/styles"
import { Heart } from "lucide-react"
import { useEffect, useState } from "react"

import { ICON } from "@modules/ds/icons"
import { loadWishlist, toggleWishlist, useWishlistState } from "./store"

/**
 * Heart toggle for a product (card corner, product photo). Renders unfilled in the static HTML, fills once the
 * shared wishlist state is loaded (modules/wishlist/store.ts). A button, never inside the card's link.
 * overlay: over a card photo: a small glass-photo disc (36px, 32px from sm) with an ink outline heart, filled when
 * saved; always visible, on light and dark photos alike. The button itself is a 44px transparent target around it.
 * photo: the product page gallery: a glass-photo disc (translucent white + blur) with an ink outline heart, filled when saved.
 * inline: a plain outlined button.
 */
export default function WishlistHeart({
  productId,
  variantId,
  labels,
  variant = "overlay",
  className,
}: {
  productId: string
  variantId?: string | null
  labels: { add: string; remove: string }
  /** overlay: small glass disc over a card photo; photo: frost disc over the gallery photo; inline: plain outlined button */
  variant?: "overlay" | "photo" | "inline"
  className?: string
}) {
  const { ids } = useWishlistState()
  const saved = ids.has(productId)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void loadWishlist()
  }, [])
  const onClick = async () => {
    if (busy) return
    setBusy(true)
    try {
      await toggleWishlist(productId, variantId)
    } catch {
      /* state rolled back by the store */
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? labels.remove : labels.add}
      data-testid="wishlist-heart"
      data-product-id={productId}
      className={cn(
        "inline-flex items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus",
        variant === "overlay" ? "group/ci size-11 focus-visible:ring-0" : variant === "photo" ? "glass-photo size-11" : "size-11 border border-foreground bg-surface hover:bg-default",
        className
      )}
    >
      {variant === "overlay" ? (
        <span className="glass-photo flex size-9 items-center justify-center rounded-full group-focus-visible/ci:outline-2 group-focus-visible/ci:outline-offset-2 group-focus-visible/ci:outline-focus sm:size-8">
          <Heart {...ICON} size={18} fill={saved ? "currentColor" : "none"} />
        </span>
      ) : (
        <Heart {...ICON} fill={saved ? "currentColor" : "none"} />
      )}
    </button>
  )
}
