"use client"

import { cn } from "@heroui/styles"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { type PointerEvent, useEffect, useRef, useState } from "react"

import { ICON } from "@modules/ds/icons"
import type { GalleryLabels } from "./gallery-frame"

export type LightboxProps = { images: React.ReactNode[]; /** Photo to open on */ index: number; labels: GalleryLabels; /** Called with the photo that was showing */ onClose: (index: number) => void }

const MAX = 4
const DOUBLE = 2.5
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Full-screen photo viewer on a native <dialog> (focus trap, Escape and an inert page for free). The photos sit in a
 * scroll-snap rail like the gallery: swipe or ← → to change. Zoom: pinch, double-tap / double-click, ctrl + wheel
 * (trackpad pinch); a zoomed photo pans with one finger or the mouse and the rail is locked meanwhile. Close: the
 * button, Escape, or a swipe down on a photo that is not zoomed. All gestures are pointer events on the rail; the
 * transform is written to the DOM directly (no re-render per frame).
 */
export default function GalleryLightbox({ images, index, labels, onClose }: LightboxProps) {
  const count = images.length
  const dialogRef = useRef<HTMLDialogElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const current = useRef(index)
  const [active, setActive] = useState(index)
  const [zoomed, setZoomed] = useState(false)
  // gesture state: transform of the showing photo, the pointers down, and what the current gesture is
  const g = useRef({ scale: 1, x: 0, y: 0, pointers: new Map<number, { x: number; y: number }>(), start: { x: 0, y: 0, t: 0, tx: 0, ty: 0, dist: 0, scale: 1 }, mode: "" as "" | "pan" | "pinch" | "pull" | "scroll", lastTap: { x: 0, y: 0, t: 0 } })

  const target = () => railRef.current?.children[current.current]?.firstElementChild as HTMLElement | undefined
  const apply = (animate = false) => {
    const el = target()
    const s = g.current
    if (!el) return
    const slide = el.parentElement!
    const mx = ((s.scale - 1) * slide.clientWidth) / 2
    const my = ((s.scale - 1) * slide.clientHeight) / 2
    s.x = Math.max(-mx, Math.min(mx, s.x))
    s.y = Math.max(-my, Math.min(my, s.y))
    el.style.transition = animate && !reduced() ? "transform 200ms" : "none"
    el.style.transform = s.scale === 1 ? "" : `translate3d(${s.x}px, ${s.y}px, 0) scale(${s.scale})`
    setZoomed(s.scale > 1)
  }
  const reset = (animate = false) => {
    Object.assign(g.current, { scale: 1, x: 0, y: 0 })
    apply(animate)
  }
  /** Zoom to `scale`, keeping the point (px, py) of the viewport under the finger */
  const zoomAt = (scale: number, px: number, py: number, animate = false) => {
    const el = target()
    const s = g.current
    if (!el) return
    const r = el.parentElement!.getBoundingClientRect()
    const ox = px - (r.left + r.width / 2)
    const oy = py - (r.top + r.height / 2)
    const next = Math.max(1, Math.min(MAX, scale))
    const k = next / s.scale
    s.x = ox - (ox - s.x) * k
    s.y = oy - (oy - s.y) * k
    s.scale = next
    if (next === 1) s.x = s.y = 0
    apply(animate)
  }

  const close = () => onClose(current.current)
  const go = (i: number) => {
    const rail = railRef.current
    if (!rail) return
    reset()
    rail.scrollTo({ left: Math.max(0, Math.min(count - 1, i)) * rail.clientWidth, behavior: reduced() ? "auto" : "smooth" })
  }

  useEffect(() => {
    const dialog = dialogRef.current
    const rail = railRef.current
    if (!dialog || !rail) return
    if (!dialog.open) dialog.showModal()
    closeRef.current?.focus()
    rail.scrollLeft = index * rail.clientWidth
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const i = Math.max(0, Math.min(count - 1, Math.round(rail.scrollLeft / (rail.clientWidth || 1))))
        if (i === current.current) return
        current.current = i
        setActive(i)
      })
    }
    // trackpad pinch arrives as ctrl + wheel; it must not zoom the page
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      zoomAt(g.current.scale * (1 - e.deltaY / 100), e.clientX, e.clientY)
    }
    rail.addEventListener("scroll", onScroll, { passive: true })
    rail.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      rail.removeEventListener("scroll", onScroll)
      rail.removeEventListener("wheel", onWheel)
      cancelAnimationFrame(raf)
      document.body.style.overflow = previous
      if (dialog.open) dialog.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per opening
  }, [])

  const dist = () => {
    const [a, b] = Array.from(g.current.pointers.values())
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const s = g.current
    if (e.pointerType === "mouse" && e.button !== 0) return
    s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (s.pointers.size === 2) {
      s.mode = "pinch"
      s.start.dist = dist()
      s.start.scale = s.scale
    } else if (s.pointers.size === 1) {
      s.mode = ""
      s.start = { ...s.start, x: e.clientX, y: e.clientY, t: e.timeStamp, tx: s.x, ty: s.y }
      if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = g.current
    if (!s.pointers.has(e.pointerId)) return
    s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (s.mode === "pinch" && s.pointers.size === 2) {
      const [a, b] = Array.from(s.pointers.values())
      zoomAt((s.start.scale * dist()) / (s.start.dist || 1), (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    if (s.pointers.size !== 1 || s.mode === "pinch") return
    const dx = e.clientX - s.start.x
    const dy = e.clientY - s.start.y
    if (!s.mode) {
      if (Math.hypot(dx, dy) < 8) return
      // zoomed: pan the photo; not zoomed: a mostly downward touch drag pulls the viewer shut, anything else is the rail's swipe
      s.mode = s.scale > 1 ? "pan" : e.pointerType !== "mouse" && dy > 0 && Math.abs(dy) > Math.abs(dx) * 1.5 ? "pull" : "scroll"
    }
    if (s.mode === "pan") {
      s.x = s.start.tx + dx
      s.y = s.start.ty + dy
      apply()
    } else if (s.mode === "pull") {
      const rail = e.currentTarget
      rail.style.transition = "none"
      rail.style.transform = `translate3d(0, ${Math.max(0, dy)}px, 0)`
      rail.style.opacity = String(Math.max(0.3, 1 - dy / 500))
    }
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const s = g.current
    if (!s.pointers.has(e.pointerId)) return
    s.pointers.delete(e.pointerId)
    const dx = e.clientX - s.start.x
    const dy = e.clientY - s.start.y
    const mode = s.mode
    if (s.pointers.size === 0) s.mode = ""
    if (mode === "pinch") {
      // the finger that stays down starts a fresh pan
      const rest = Array.from(s.pointers.values())[0]
      if (rest) s.start = { ...s.start, x: rest.x, y: rest.y, tx: s.x, ty: s.y, t: 0 }
      if (s.scale < 1.05) reset(true)
      return
    }
    if (mode === "pull") {
      const rail = e.currentTarget
      if (e.type !== "pointercancel" && dy > 100) return close()
      rail.style.transition = reduced() ? "none" : "transform 200ms, opacity 200ms"
      rail.style.transform = ""
      rail.style.opacity = ""
      return
    }
    // a tap; two of them close together in time and place toggle the zoom
    if (e.type === "pointercancel" || mode || Math.hypot(dx, dy) > 8 || e.timeStamp - s.start.t > 300) return
    const last = s.lastTap
    if (e.timeStamp - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32) {
      s.lastTap.t = 0
      if (s.scale > 1) reset(true)
      else zoomAt(DOUBLE, e.clientX, e.clientY, true)
    } else s.lastTap = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  }

  const photoN = (i: number) => labels.photoN.replace("{n}", String(i + 1)).replace("{total}", String(count))
  const disc = "glass-photo flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus"
  return (
    <dialog
      ref={dialogRef}
      aria-label={labels.gallery}
      aria-roledescription={count > 1 ? "carousel" : undefined}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(current.current + 1)
        else if (e.key === "ArrowLeft") go(current.current - 1)
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-background p-0 text-foreground backdrop:bg-background"
      data-testid="gallery-lightbox"
      data-zoomed={zoomed}
    >
      <div
        ref={railRef}
        tabIndex={0}
        role="group"
        aria-label={labels.gallery}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn("no-scrollbar flex size-full snap-x snap-mandatory overscroll-contain outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", zoomed ? "touch-none overflow-hidden" : "touch-pan-x overflow-x-auto overflow-y-hidden", zoomed ? "cursor-grab" : "cursor-zoom-in")}
      >
        {images.map((image, i) => (
          <div key={i} role="group" aria-roledescription={count > 1 ? "slide" : undefined} aria-label={photoN(i)} className="size-full shrink-0 snap-center overflow-hidden">
            <div className="size-full will-change-transform">{image}</div>
          </div>
        ))}
      </div>
      {count > 1 && (
        <p aria-hidden="true" className="glass-photo pointer-events-none absolute left-3 top-3 flex h-11 items-center rounded-full px-4 text-sm tabular-nums" data-testid="lightbox-counter">
          {active + 1} / {count}
        </p>
      )}
      <button ref={closeRef} type="button" onClick={close} aria-label={labels.close} className={cn(disc, "absolute right-3 top-3")} data-testid="lightbox-close">
        <X {...ICON} />
      </button>
      {count > 1 && (
        <>
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label={labels.prev} className={cn(disc, "absolute left-3 top-1/2 hidden -translate-y-1/2 disabled:invisible sm:flex")}>
            <ChevronLeft {...ICON} />
          </button>
          <button type="button" onClick={() => go(active + 1)} disabled={active === count - 1} aria-label={labels.next} className={cn(disc, "absolute right-3 top-1/2 hidden -translate-y-1/2 disabled:invisible sm:flex")}>
            <ChevronRight {...ICON} />
          </button>
        </>
      )}
      <p role="status" className="sr-only">
        {count > 1 ? photoN(active) : ""}
      </p>
    </dialog>
  )
}
