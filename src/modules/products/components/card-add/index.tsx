"use client"

import { cn } from "@heroui/styles"
import { Check, LoaderCircle, Plus } from "lucide-react"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState, useTransition } from "react"

import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated, openCart } from "@lib/util/cart-events"
import type { ProductCardData } from "@modules/ds"
import { ICON } from "@modules/ds/icons"
import type { QuickViewLabels } from "./quick-view"

// Fetched the first time a multi-variant "+" is pressed: the quick view (sheet, option radios) is not hydrated with
// every card on a listing page.
const QuickView = dynamic(() => import("./quick-view"), { ssr: false })

export type CardAddLabels = QuickViewLabels & {
  /** "Add {title} to cart" */
  addToCartTitle: string
  /** "Choose options for {title}" */
  chooseOptions: string
  addedShort: string
  addError: string
  soldOut: string
}

const fill = (s: string, title: string) => s.replace("{title}", title)

/**
 * The "+" in a card's bottom-right corner. One variant: adds it straight to the cart (spinner while pending, a tick
 * for 1.6 s, the header count refreshes through CART_UPDATED_EVENT). Several variants: opens the quick view to pick
 * one. Sold out: disabled. A small glass-photo disc (36px, 32px from sm) with an ink icon, always visible; the button
 * itself is a 44px transparent target around it.
 */
export default function CardAdd({ product, countryCode, labels }: { product: ProductCardData; countryCode: string; labels: CardAddLabels }) {
  const [pending, start] = useTransition()
  const [state, setState] = useState<"idle" | "added" | "error">("idle")
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const variants = product.variants ?? []
  const single = variants.length === 1 ? variants[0] : null
  const soldOut = !!product.soldOut || (variants.length > 0 && !variants.some((v) => v.inStock))
  const flash = (next: "added" | "error") => {
    setState(next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setState("idle"), next === "added" ? 1600 : 3000)
  }

  const onClick = () => {
    if (soldOut || pending) return
    if (!single) {
      setOpen(true)
      return
    }
    start(async () => {
      try {
        await addToCart({ variantId: single.id, quantity: 1, countryCode })
        notifyCartUpdated()
        openCart()
        flash("added")
      } catch {
        flash("error")
      }
    })
  }

  const label = soldOut ? `${labels.soldOut}: ${product.title}` : single ? fill(labels.addToCartTitle, product.title) : fill(labels.chooseOptions, product.title)
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={soldOut}
        aria-disabled={soldOut || pending || undefined}
        aria-busy={pending || undefined}
        aria-label={label}
        aria-haspopup={!single && !soldOut ? "dialog" : undefined}
        title={soldOut ? labels.soldOut : undefined}
        data-testid="card-add"
        className={cn(
          "group/ci inline-flex size-11 items-center justify-center rounded-full outline-none",
          "disabled:cursor-not-allowed disabled:opacity-50"
        )}
      >
        <span className={cn("glass-photo flex size-9 items-center justify-center rounded-full group-focus-visible/ci:outline-2 group-focus-visible/ci:outline-offset-2 group-focus-visible/ci:outline-focus sm:size-8", state === "error" && "outline-2 outline-offset-2 outline-danger")}>
        {pending ? (
          <LoaderCircle {...ICON} size={18} strokeWidth={2} className="animate-spin motion-reduce:animate-none" />
        ) : state === "added" ? (
          <Check {...ICON} size={18} strokeWidth={2} />
        ) : (
          <Plus {...ICON} size={18} strokeWidth={2} />
        )}
        </span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {state === "added" ? `${labels.addedShort}: ${product.title}` : state === "error" ? labels.addError : ""}
      </span>
      {open && <QuickView product={product} countryCode={countryCode} labels={labels} onClose={() => setOpen(false)} />}
    </>
  )
}
