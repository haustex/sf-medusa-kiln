"use client"

import { cn } from "@heroui/styles"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Children, type ComponentType, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"

import { ICON } from "@modules/ds/icons"
import type { LightboxProps } from "./gallery-lightbox"

export type GalleryLabels = {
  /** Name of the carousel ("Photos: {title}", filled) */
  gallery: string
  /** "Photo {n} of {total}" */
  photoN: string
  /** "Show photo {n}" */
  showPhoto: string
  prev: string
  next: string
  /** "Enlarge photo" (a single photo) */
  zoom: string
  /** "Enlarge photo {n} of {total}" */
  zoomN: string
  close: string
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Client shell of the product gallery. The rail (children, one photo per slide) is server-rendered and scrolls and
 * snaps on its own (CSS scroll-snap), so swiping works without JS. With JS: arrows, thumbnails, keyboard (← → Home
 * End), mouse drag, the segment bar over the photo's bottom edge, and the lightbox (its code is fetched on first use).
 * Every photo is covered by a transparent button "Enlarge photo n of m" that opens the lightbox (click, tap, Enter,
 * Space); only the shown photo's button is a tab stop, and the arrow keys move focus along with the photo. ARIA: a
 * region with roledescription "carousel", every slide a group "slide" named "Photo n of m"; a polite status line
 * announces the photo after a change. The segment bar is a pointer shortcut only (hidden from assistive tech, which
 * has the thumbnails, the arrow keys and the status line).
 */
export default function GalleryFrame({ thumbs, zoom, labels, overlay, className, children }: { thumbs: React.ReactNode[]; /** The photos at full size for the lightbox; [] = no lightbox (placeholder) */ zoom: React.ReactNode[]; labels: GalleryLabels; /** Controls over the top-right corner of the photo (wishlist heart, share) */ overlay?: React.ReactNode; className?: string; children: React.ReactNode }) {
  const slides = Children.toArray(children)
  const count = slides.length
  const many = count > 1
  const railRef = useRef<HTMLDivElement>(null)
  const thumbsRef = useRef<HTMLOListElement>(null)
  const photoRefs = useRef<(HTMLButtonElement | null)[]>([])
  const drag = useRef({ id: -1, x: 0, left: 0, moved: false })
  const shown = useRef(0)
  const [active, setActive] = useState(0)
  const [announce, setAnnounce] = useState("")
  const [box, setBox] = useState<number | null>(null)
  const [Lightbox, setLightbox] = useState<ComponentType<LightboxProps> | null>(null)
  const photoN = (i: number) => labels.photoN.replace("{n}", String(i + 1)).replace("{total}", String(count))

  // the rail's scroll position is the source of truth: thumbnails and the segment bar follow it
  useEffect(() => {
    const rail = railRef.current
    if (!rail || !many) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const i = Math.max(0, Math.min(count - 1, Math.round(rail.scrollLeft / (rail.clientWidth || 1))))
        if (i === shown.current) return
        shown.current = i
        setActive(i)
        setAnnounce(labels.photoN.replace("{n}", String(i + 1)).replace("{total}", String(count)))
      })
    }
    rail.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      rail.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(raf)
    }
  }, [count, many, labels.photoN])

  // keep the active thumbnail in view inside its own strip (never scrolls the page)
  useEffect(() => {
    const strip = thumbsRef.current
    const item = strip?.children[active] as HTMLElement | undefined
    if (!strip || !item || strip.scrollHeight <= strip.clientHeight) return
    strip.scrollTo({ top: item.offsetTop - (strip.clientHeight - item.offsetHeight) / 2, behavior: reduced() ? "auto" : "smooth" })
  }, [active])

  // focus back to the shown photo's button once the lightbox is gone (the dialog is unmounted before it can hand it back)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (box !== null) wasOpen.current = true
    else if (wasOpen.current) {
      wasOpen.current = false
      photoRefs.current[shown.current]?.focus({ preventScroll: true })
    }
  }, [box])

  const go = (i: number, smooth = true) => {
    const rail = railRef.current
    if (!rail) return
    const to = Math.max(0, Math.min(count - 1, i))
    rail.scrollTo({ left: to * rail.clientWidth, behavior: smooth && !reduced() ? "smooth" : "auto" })
    if (to === shown.current) return
    shown.current = to
    setActive(to)
    setAnnounce(photoN(to))
  }

  const open = (i: number) => {
    if (!zoom.length) return
    setBox(i)
    if (!Lightbox) import("./gallery-lightbox").then((m) => setLightbox(() => m.default))
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!many || box !== null) return
    const to = e.key === "ArrowRight" ? active + 1 : e.key === "ArrowLeft" ? active - 1 : e.key === "Home" ? 0 : e.key === "End" ? count - 1 : null
    if (to === null) return
    e.preventDefault()
    // focus travels with the photo, so Enter keeps opening the one that is shown
    const onPhoto = photoRefs.current.includes(document.activeElement as HTMLButtonElement)
    go(to)
    if (onPhoto) photoRefs.current[Math.max(0, Math.min(count - 1, to))]?.focus({ preventScroll: true })
  }

  // Mouse drag (touch swipes natively): follow the pointer with snapping off, then settle on the nearest photo
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !many) return
    drag.current = { id: e.pointerId, x: e.clientX, left: e.currentTarget.scrollLeft, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) < 5) return
    const rail = e.currentTarget
    if (!d.moved) {
      d.moved = true
      rail.setPointerCapture(e.pointerId)
      rail.style.scrollSnapType = "none"
    }
    rail.scrollLeft = d.left - dx
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    if (!d.moved) return
    const rail = e.currentTarget
    const dx = e.clientX - d.x
    const from = Math.round(d.left / (rail.clientWidth || 1))
    go(Math.abs(dx) > 40 ? from + (dx < 0 ? 1 : -1) : from)
    // snapping back on once the settle scroll is over (scrollend where supported, else a timer)
    const restore = () => {
      rail.style.scrollSnapType = ""
      rail.removeEventListener("scrollend", restore)
      clearTimeout(timer)
    }
    const timer = setTimeout(restore, 600)
    rail.addEventListener("scrollend", restore)
  }
  const onPhotoClick = (i: number) => {
    // the click that ends a drag is not a click on the photo
    if (drag.current.moved) {
      drag.current.moved = false
      return
    }
    open(i)
  }

  const disc = "glass-photo flex items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus"
  const arrow = cn(disc, "absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 opacity-0 transition-opacity focus-visible:opacity-100 group-hover/gal:opacity-100 disabled:invisible motion-reduce:transition-none sm:flex")

  return (
    <div role="region" aria-roledescription={many ? "carousel" : undefined} aria-label={labels.gallery} onKeyDown={onKeyDown} className={cn("flex flex-col gap-stack-sm", className)} data-testid="product-gallery">
      {/* from sm the thumbnail strip takes a fixed 64px column on the left; it is absolutely placed, so its height follows the photo and nothing shifts */}
      <div className={cn("relative", many && "sm:pl-19")}>
        {many && (
          <ol ref={thumbsRef} className="no-scrollbar absolute -inset-y-3 -left-3 hidden w-22 flex-col p-3 gap-stack-sm overflow-y-auto sm:flex" data-testid="gallery-thumbs">
            {thumbs.map((thumb, i) => (
              <li key={i} className="shrink-0">
                <button type="button" onClick={() => go(i)} aria-label={labels.showPhoto.replace("{n}", String(i + 1))} aria-current={i === active ? "true" : undefined} className={cn("block w-full overflow-hidden rounded-control shadow-photo outline-2 -outline-offset-2 focus-visible:outline-[3px] focus-visible:outline-focus", i === active ? "outline-foreground" : "outline-transparent hover:opacity-80")}>
                  {thumb}
                </button>
              </li>
            ))}
          </ol>
        )}
        <div className="group/gal relative">
          <div
            ref={railRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="no-scrollbar -mx-container-x flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain shadow-photo select-none sm:mx-0 sm:rounded-media [&_img]:pointer-events-none"
            data-testid="gallery-rail"
          >
            {slides.map((slide, i) => (
              <div key={i} role={many ? "group" : undefined} aria-roledescription={many ? "slide" : undefined} aria-label={many ? photoN(i) : undefined} className="relative w-full shrink-0 snap-center">
                {slide}
                {zoom.length > 0 && (
                  <button
                    ref={(el) => {
                      photoRefs.current[i] = el
                    }}
                    type="button"
                    tabIndex={i === active ? 0 : -1}
                    onClick={() => onPhotoClick(i)}
                    aria-label={many ? labels.zoomN.replace("{n}", String(i + 1)).replace("{total}", String(count)) : labels.zoom}
                    aria-haspopup="dialog"
                    className="absolute inset-0 cursor-zoom-in outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:rounded-media"
                    data-testid="gallery-photo"
                  />
                )}
              </div>
            ))}
          </div>
          {overlay && <div className="absolute right-3 top-3 z-10">{overlay}</div>}
          {many && (
            <>
              <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label={labels.prev} className={cn(arrow, "left-3")}>
                <ChevronLeft {...ICON} />
              </button>
              <button type="button" onClick={() => go(active + 1)} disabled={active === count - 1} aria-label={labels.next} className={cn(arrow, "right-3")}>
                <ChevronRight {...ICON} />
              </button>
              {/* segment bar: thin flat segments in a glass pill (legible on any photo), the shown one longer and ink; 24px targets */}
              <div aria-hidden="true" className="glass-photo absolute bottom-3 left-1/2 z-10 flex h-6 max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center rounded-full px-1.5" data-testid="gallery-segments">
                {slides.map((_, i) => (
                  <button key={i} type="button" tabIndex={-1} onClick={() => go(i)} data-active={i === active} className={cn("flex h-6 min-w-2 shrink items-center px-[3px] transition-[width] duration-200 motion-reduce:transition-none", i === active ? "w-9" : "w-5")}>
                    <span className={cn("block h-[3px] w-full rounded-full transition-colors motion-reduce:transition-none", i === active ? "bg-foreground" : "bg-foreground/30")} />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        {announce}
      </p>
      {box !== null && Lightbox && (
        <Lightbox
          images={zoom}
          index={box}
          labels={labels}
          onClose={(i) => {
            setBox(null)
            go(i, false)
          }}
        />
      )}
    </div>
  )
}
