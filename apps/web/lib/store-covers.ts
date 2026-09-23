import { isUsableNextImageSrc } from "@/lib/media/image-src";

/** Fallback storefront cover images (stable hash assignment). */
export const STORE_COVER_FALLBACKS = [
  "/images/ajeeb/stores/store-baqala-01.png",
  "/images/ajeeb/stores/store-baqala-02.png",
  "/images/ajeeb/stores/store-baqala-03.png",
  "/images/ajeeb/stores/store-baqala-04.png",
] as const;

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Resolve merchant cover image:
 * 1. `cover_image_url` when present
 * 2. else stable fallback from merchant id + name hash
 */
export function resolveStoreCoverImage(
  merchantId: string,
  merchantName: string,
  coverImageUrl?: string | null
): string {
  if (isUsableNextImageSrc(coverImageUrl)) return coverImageUrl.trim();

  const key = `${merchantId}:${merchantName}`;
  const index = hashString(key) % STORE_COVER_FALLBACKS.length;
  return STORE_COVER_FALLBACKS[index];
}
