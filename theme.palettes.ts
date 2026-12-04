/**
 * Colour presets for `colors` in theme.config.ts. Pick one (`colors: palettes.neutral`), copy one and change it, or
 * write your own object of the same shape. Kept free of imports: theme.config.ts is read by client components too.
 *
 * Roles (CSS variable, Tailwind utility):
 * - `background` (`--k-white`): the page.
 * - `ink`: text, primary buttons, icons, focus ring. `inkHover`: a primary button under the pointer.
 * - `muted`: secondary text and placeholders; 4.5:1 or better on the background, `soft` and `softHover`.
 * - `soft`: quiet surfaces (category tiles, value props, the "at a glance" panel, chip hover, skeletons);
 *   `softHover`: the same surface under the pointer and the ground of a "new" badge.
 * - `border`: hairlines, dividers and the line of a chip; decorative, never the only edge of an input.
 * - `decor` (`text-decor`, `border-decor`): decoration only (rules); too light for text.
 * - `control` (`border-control`): borders that must be seen: inputs, selects, checkboxes (3:1 or better).
 * - `link` / `linkHover` (`text-link`, `hover:text-link-hover`): text links and accent icons.
 * - `eyebrow` (`text-eyebrow`): small uppercase labels above a title and footer column titles.
 * - `deep` (`bg-deep`, `text-deep`): dark banners and hero slides without a photo (white text), badge text on
 *   `softHover`.
 * - `brand`: the 50–900 scale the roles are picked from (`--k-brand-50` … `--k-brand-900`, `bg-brand-100`, …):
 *   50/100 surfaces, 200/300 lines and decoration (never text), 600 and darker carry text on white.
 */
export type Palette = {
  background: string
  ink: string
  inkHover: string
  muted: string
  border: string
  control: string
  soft: string
  softHover: string
  decor: string
  link: string
  linkHover: string
  eyebrow: string
  deep: string
  brand: Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>
}

/**
 * Neutral (the default): black on white, grey surfaces and lines, no accent colour; links are ink with an underline.
 * On white / soft / softHover: ink 19.6 / 17.9 / 16.4, muted 5.5 / 5.0 / 4.6; control 3.5 / 3.2.
 */
const neutral: Palette = {
  background: "#ffffff",
  ink: "#0c0c0c",
  inkHover: "#2b2b2b",
  muted: "#696969",
  border: "#e5e5e5",
  control: "#8a8a8a",
  soft: "#f5f5f5",
  softHover: "#ebebeb",
  decor: "#a3a3a3",
  link: "#0c0c0c",
  linkHover: "#4a4a4a",
  eyebrow: "#696969",
  deep: "#0c0c0c",
  brand: { 50: "#f5f5f5", 100: "#ebebeb", 200: "#e5e5e5", 300: "#c4c4c4", 400: "#a3a3a3", 500: "#8a8a8a", 600: "#696969", 700: "#4a4a4a", 800: "#2b2b2b", 900: "#0c0c0c" },
}

/**
 * Ivory Taupe: warm ink, ivory surfaces, sand lines, no accent colour (the default of 0.17.0). Not tested since the
 * link / eyebrow / deep roles were added in 0.18.0: run `pnpm check:a11y` against a build before using it.
 * On white / soft / softHover: ink 11.9 / 11.0 / 10.1, muted 5.5 / 5.1 / 4.6; control 3.6 / 3.3.
 */
const ivoryTaupe: Palette = {
  background: "#ffffff",
  ink: "#3a3732",
  inkHover: "#4a4640",
  muted: "#766759",
  border: "#e6d8c8",
  control: "#968574",
  soft: "#faf6ec",
  softHover: "#f3ecdd",
  decor: "#a89a8c",
  link: "#3a3732",
  linkHover: "#5c5148",
  eyebrow: "#766759",
  deep: "#3a3732",
  brand: { 50: "#faf6ec", 100: "#f3ecdd", 200: "#e6d8c8", 300: "#cdbdaa", 400: "#a89a8c", 500: "#968574", 600: "#766759", 700: "#5c5148", 800: "#4a4640", 900: "#3a3732" },
}

/**
 * Sage Green: near-black ink, sage surfaces and lines, green as an accent for links, eyebrows and dark banners.
 * On white / soft / softHover: ink 19.8 / 18.8 / 17.4, muted 6.0 / 5.7 / 5.3, link 5.2 / 4.9 / 4.5; control
 * 3.8 / 3.6; white on deep 10.0. Brand 200 and 300 are 1.3:1 and 1.8:1 on white: lines and decoration only.
 */
const sageGreen: Palette = {
  background: "#ffffff",
  ink: "#0a0a0a",
  inkHover: "#2a2a2a",
  muted: "#66635d",
  border: "#d2eac9",
  control: "#52924f",
  soft: "#f4fbf2",
  softHover: "#e7f4e1",
  decor: "#a8cba0",
  link: "#3f7a3d",
  linkHover: "#30612f",
  eyebrow: "#3f7a3d",
  deep: "#214b21",
  brand: { 50: "#f4fbf2", 100: "#e7f4e1", 200: "#d2eac9", 300: "#a8cba0", 400: "#86b97d", 500: "#6aa565", 600: "#52924f", 700: "#3f7a3d", 800: "#30612f", 900: "#214b21" },
}

export const palettes = { neutral, ivoryTaupe, sageGreen }
