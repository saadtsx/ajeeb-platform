/** Hard cap: each product_master row can show at most this many images. */
export const MAX_PRODUCT_GALLERY_IMAGES = 3;

export function limitProductGallery(urls: Array<string | null | undefined>): string[] {
  return [
    ...new Set(
      urls
        .map((url) => url?.trim())
        .filter((url): url is string => Boolean(url))
    ),
  ].slice(0, MAX_PRODUCT_GALLERY_IMAGES);
}
