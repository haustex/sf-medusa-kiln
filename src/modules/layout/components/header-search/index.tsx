import { buttonVariants, cn, searchFieldVariants } from "@heroui/styles"
import { __iconData as search } from "lucide-react/icons/search"

import { Icon } from "@modules/ds/icons"

type HeaderSearchProps = {
  action: string
  placeholder: string
  label: string
  /** Name of the search landmark; pages with two search forms need different names (axe landmark-unique) */
  formLabel: string
  defaultValue?: string
  /** Visible submit button (search page). */
  submitLabel?: string
  className?: string
}

/**
 * Centered header search (glass pill on the frost header): HeroUI SearchField styles on a plain GET form.
 * Server component, so the header ships no JS for it and works without JS.
 */
export default function HeaderSearch({ action, placeholder, label, formLabel, defaultValue, submitLabel, className }: HeaderSearchProps) {
  const s = searchFieldVariants({ fullWidth: true })
  return (
    <form role="search" aria-label={formLabel} method="get" action={action} className={cn("w-full", className)}>
      <div className={cn(s.base(), submitLabel && "flex-row items-center gap-stack-sm")}>
        <label
          className={cn(
            s.group(),
            "glass h-11 rounded-button border-0 [--k-glass-line:var(--k-control)] hover:bg-(--k-glass-bg) md:h-12"
          )}
        >
          <span className="sr-only">{label}</span>
          <Icon icon={search} size={18} strokeWidth={1.75} className={s.searchIcon()} />
          <input
            type="search"
            name="q"
            placeholder={placeholder}
            defaultValue={defaultValue}
            autoComplete="off"
            enterKeyHint="search"
            className={s.input()}
          />
        </label>
        {submitLabel && (
          <button type="submit" className={cn(buttonVariants({ variant: "primary" }), "h-11 shrink-0 px-5 md:h-12")}>
            {submitLabel}
          </button>
        )}
      </div>
    </form>
  )
}
