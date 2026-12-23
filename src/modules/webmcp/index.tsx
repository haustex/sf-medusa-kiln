"use client"

import { useEffect, useRef, useState, type ComponentType } from "react"

import type { WebMcpToolsProps } from "./tools"

type ModelContext = { registerTool?: unknown; waitForToolsUntil?: (promise: Promise<unknown>) => void }

/**
 * WebMCP (theme.config.ts `webmcp`, off by default; experimental, a Chrome origin trial): where the browser offers
 * `document.modelContext`, the shop's tools for an agent in the browser are loaded and registered (./tools). This
 * loader is all a browser without the API ever gets: one check, no request, nothing rendered. It is mounted by the
 * main layout and the checkout layout; nothing else in the theme declares a tool (no `toolname` form attributes).
 *
 * The check runs right at hydration, not when the browser is idle: agents read a page's tools within a few seconds
 * of loading it. It names `document.modelContext.registerTool` on purpose: an API of another shape is left alone,
 * and scanners that look for WebMCP in a page's own scripts find it in a script of the first HTML.
 */
export default function WebMcp(props: WebMcpToolsProps) {
  const [Tools, setTools] = useState<ComponentType<WebMcpToolsProps> | null>(null)
  const ready = useRef<() => void>(() => {})

  useEffect(() => {
    let off = false
    try {
      if (!("modelContext" in document)) return
      const modelContext = (document as Document & { modelContext?: ModelContext }).modelContext
      if (!modelContext || typeof modelContext.registerTool !== "function") return
      // Chrome 160+: wait for the tools that are still being loaded instead of reading an empty list
      const loading = new Promise<void>((resolve) => (ready.current = resolve))
      try {
        modelContext.waitForToolsUntil?.(loading)
      } catch {}
      import("./tools").then(
        (m) => (off ? ready.current() : setTools(() => m.default)),
        () => ready.current()
      )
    } catch {}
    return () => {
      off = true
      ready.current()
    }
  }, [])

  // After the tools' own effects (children first): each registration is under way and holds the browser itself
  useEffect(() => {
    if (Tools) ready.current()
  }, [Tools])

  return Tools ? <Tools {...props} /> : null
}
