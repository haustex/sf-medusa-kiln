import { __iconData as leaf } from "lucide-react/icons/leaf"
import { __iconData as packageOpen } from "lucide-react/icons/package-open"
import { __iconData as truck } from "lucide-react/icons/truck"
import { __iconData as undo2 } from "lucide-react/icons/undo-2"

import config from "@theme"
import { cn } from "@heroui/styles"
import type { Dictionary } from "@lib/i18n/dictionaries"
import { Icon } from "@modules/ds/icons"

/** One icon per value line, in order (lucide) */
const icons = [packageOpen, leaf, truck, undo2]

/**
 * Value props as a full-bleed band (edge to edge, the content stays in the container). theme.config.ts
 * valueProps.tone: "soft" = the soft surface with ink titles, muted body and decor icons; "ink" = an ink band with
 * white titles and icons and a light body (AA on ink). 2 × 2 on phones and tablets, one row of 4 from lg.
 */
export default function ValueProps({ t }: { t: Dictionary["home"] }) {
  const ink = config.valueProps.tone === "ink"
  return (
    <section aria-labelledby="values-title" className={cn("py-section", ink ? "bg-foreground text-background" : "bg-default text-foreground")} data-testid="value-props">
      <h2 id="values-title" className="sr-only">
        {t.valuesTitle}
      </h2>
      <ul className="content-container grid grid-cols-2 gap-x-gutter gap-y-stack-lg lg:grid-cols-4">
        {t.values.map((v, i) => {
          return (
            <li key={v.title} className="flex flex-col gap-stack-sm sm:flex-row sm:gap-stack-md">
              <Icon icon={icons[i % icons.length]} size={24} className={cn("shrink-0", ink ? "text-background" : "text-decor")} />
              <div className="flex flex-col gap-stack-xs">
                <h3 className="text-sm font-medium sm:text-base">{v.title}</h3>
                <p className={cn("text-sm", ink ? "text-background/70" : "text-muted")}>{v.body}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
