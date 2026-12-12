"use client"

import { ArrowRight } from "@modules/ds/icons"
import Link from "@modules/common/components/app-link"
import { IconButton } from "@modules/common/components/ui"
import { useEffect, useLayoutEffect, useState } from "react"

const STORAGE_KEY = "kiln_market_banner_dismissed"
/** This visit's answer of /api/market-suggest ("1" / "0"), so it is asked once per tab, not on every page load */
const COUNTRY_KEY = "kiln_market_banner_country"

let asking: Promise<boolean> | null = null

/** With markets.suggest.countryHeader: is this visitor in the country of the market the banner points to? Asked once. */
const inTargetCountry = () => (asking ??= askCountry())

async function askCountry(): Promise<boolean> {
  try {
    const known = window.sessionStorage.getItem(COUNTRY_KEY)
    if (known === "1" || known === "0") return known === "1"
  } catch {}
  try {
    const res = await fetch("/api/market-suggest", { cache: "no-store", signal: AbortSignal.timeout(4000) })
    const show = res.ok && (await res.json()).show === true
    try {
      window.sessionStorage.setItem(COUNTRY_KEY, show ? "1" : "0")
    } catch {}
    return show
  } catch {
    // no answer: no suggestion
    return false
  }
}

/**
 * theme.config.ts markets.suggest: a small dismissible pill on one market pointing to another ("Shopping from the
 * US? → Go to the US store"). Every visitor of market `on` sees it until closed; with `byCountry`
 * (markets.suggest.countryHeader) only visitors whose country is that of the market it points to, which the banner
 * asks /api/market-suggest after the page has loaded. Never a redirect, only this suggestion. Fixed position, shown
 * once the web fonts are in: a fixed element that changes height when the font swaps still counts as a layout
 * shift, an element that appears afterwards does not. Once decided (shown, or dismissed earlier) it tells the chat
 * launcher (`k:dock`, before paint), which waits for that to appear above it.
 */
export default function MarketBanner({ href, text, cta, closeLabel, lang, byCountry = false }: { href: string; text: string; cta: string; closeLabel: string; lang: string; byCountry?: boolean }) {
  const [state, setState] = useState<"pending" | "shown" | "hidden">("pending")
  const visible = state === "shown"

  useEffect(() => {
    let show = true
    try {
      show = window.localStorage.getItem(STORAGE_KEY) !== "1"
    } catch {}
    let alive = true
    const ready = document.fonts?.ready ?? Promise.resolve()
    // dismissed earlier: nothing to ask
    const wanted = show && byCountry ? inTargetCountry() : Promise.resolve(show)
    Promise.all([wanted, ready]).then(([yes]) => alive && setState(yes ? "shown" : "hidden"))
    return () => {
      alive = false
    }
  }, [byCountry])

  useLayoutEffect(() => {
    // The chat launcher (modules/ai-chat) stacks above whatever carries data-k-dock; before paint, so the launcher
    // and the banner come in within the same frame
    if (state !== "pending") window.dispatchEvent(new Event("k:dock"))
  }, [state])

  if (!visible) return null

  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1")
    } catch {}
    setState("hidden")
  }

  return (
    <div
      role="region"
      aria-label={text}
      lang={lang}
      data-testid="market-banner"
      data-k-dock=""
      className="frost fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-media border border-separator py-2 pl-4 pr-2 text-sm shadow-lift sm:inset-x-auto sm:right-6"
    >
      <span className="text-muted">{text}</span>
      <Link href={href} prefetch={false} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 text-link hover:text-link-hover" onClick={dismiss}>
        {cta}
        <ArrowRight className="ml-1" />
      </Link>
      <IconButton type="button" aria-label={closeLabel} onClick={dismiss} className="ml-auto">
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
        </svg>
      </IconButton>
    </div>
  )
}
