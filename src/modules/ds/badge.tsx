import { cn } from "@heroui/styles"

export type BadgeTone = "neutral" | "new" | "sale" | "stock" | "low"

/**
 * Small label on cards and PDPs ("Handmade", "Custom", "Baru", "-20%", "Sisa 2"). Palette only (docs/keputusan.md
 * "Palet v3"): Soft / Ink / White + Control border; "new" is Deep on brand 100. `overPhoto`: a glass-photo pill (translucent white, hairline,
 * blur; solid where there is no backdrop-filter) for labels over a photo.
 */
const tones: Record<BadgeTone, string> = {
  neutral: "bg-default text-foreground",
  new: "bg-brand-100 text-deep",
  sale: "bg-surface text-foreground border border-control",
  stock: "bg-default text-foreground",
  low: "bg-surface text-foreground border border-control",
}

export default function Badge({
  children,
  tone = "neutral",
  size = "sm",
  overPhoto,
  className,
}: {
  children: React.ReactNode
  tone?: BadgeTone
  size?: "xs" | "sm" | "md"
  /** Over a photo: glass-photo pill (Ink text), whatever the tone */
  overPhoto?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-medium leading-none whitespace-nowrap",
        size === "xs" ? "h-5.5 px-2 text-[12px]" : size === "sm" ? "h-6 px-2.5 text-xs" : "h-7 px-3 text-sm",
        overPhoto ? "chip-over-photo" : tones[tone],
        className
      )}
    >
      {children}
    </span>
  )
}
