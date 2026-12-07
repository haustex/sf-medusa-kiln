import { getImageProps } from "next/image"

import { cleanSlug } from "@lib/util/image-name"
import { imageRef, imageSrcSet, imageUrl } from "@lib/util/image-url"
import { ProductImage } from "@modules/ds"
import GalleryFrame, { type GalleryLabels } from "./gallery-frame"

/**
 * Product gallery, a carousel on CSS scroll-snap (gallery-frame.tsx): one big 1:1 photo per slide (swipe on phones,
 * full-bleed; from sm: drag / scroll, round glass arrows on hover, a vertical thumbnail strip on the left), a segment
 * bar over the photo's bottom edge, the wishlist heart and share button (`action`) over its top-right corner, and a
 * full-screen lightbox on click / Enter (gallery-lightbox.tsx, loaded on first use). Photo and thumbnails carry the
 * soft photo shadow (--k-shadow-photo). Server-rendered images: the first one
 * is the priority (LCP) photo with its preload, the rest are lazy. Photos are named {handle}-{n} in their URLs.
 * `images[].alt`: the photo's own text (medusa-image-alt); without one: "{title} (photo n of m)".
 */
export default function Gallery({ images, handle, alt, action, labels }: { images: { id: string; url: string; alt?: string | null }[]; handle: string; alt: string; /** Controls over the photo (the wishlist heart, share) */ action?: React.ReactNode; labels: GalleryLabels }) {
  const list: { id: string; url: string; alt?: string | null }[] = images.length ? images : [{ id: "placeholder", url: "" }]
  const total = list.length
  const altOf = (i: number) => list[i].alt || (total > 1 ? `${alt} (${labels.photoN.replace("{n}", String(i + 1)).replace("{total}", String(total))})` : alt)
  const name = (i: number) => `${cleanSlug(handle)}-${i + 1}`
  return (
    <GalleryFrame
      labels={labels}
      overlay={action}
      thumbs={total > 1 ? list.map((img, i) => <ProductImage key={img.id} src={img.url || null} name={name(i)} alt="" sizes="64px" />) : []}
      zoom={images.length ? list.map((img, i) => <ZoomImage key={img.id} src={img.url} name={name(i)} alt={altOf(i)} />) : []}
    >
      {list.map((img, i) => (
        <ProductImage key={img.id} src={img.url || null} name={name(i)} alt={altOf(i)} priority={i === 0} sizes={total > 1 ? "(min-width: 1280px) 520px, (min-width: 1024px) 42vw, (min-width: 640px) 85vw, 100vw" : "(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"} />
      ))}
    </GalleryFrame>
  )
}

/** The photo at full size for the lightbox (uncropped, lazy; only rendered once the lightbox is open) */
function ZoomImage({ src, name, alt }: { src: string; name: string; alt: string }) {
  const file = imageRef("produk", name, src)
  const common = { alt, width: 1600, height: 1600, loading: "lazy" as const, decoding: "async" as const, draggable: false, className: "size-full object-contain" }
  if (!file) {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- next/image's own props, alt among them
    return <img {...getImageProps({ src, sizes: "100vw", ...common }).props} />
  }
  return (
    <picture className="block size-full">
      <source type="image/avif" srcSet={imageSrcSet(file, "avif")} sizes="100vw" />
      <source type="image/webp" srcSet={imageSrcSet(file, "webp")} sizes="100vw" />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt is in `common` */}
      <img src={imageUrl(file, "jpeg", 1600)} srcSet={imageSrcSet(file, "jpeg")} sizes="100vw" {...common} />
    </picture>
  )
}
