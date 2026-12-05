import { siteManifest } from "@lib/seo/icons"
import type { MetadataRoute } from "next"

/** GET /manifest.webmanifest: see siteManifest (theme.config.ts `brand` and `brand.icons`) */
export default function manifest(): MetadataRoute.Manifest {
  return siteManifest()
}
