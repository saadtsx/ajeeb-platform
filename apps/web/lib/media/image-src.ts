/** next/image accepts absolute http(s) URLs or site-relative paths starting with `/`. */
export function isUsableNextImageSrc(src: string | null | undefined): src is string {
  const value = src?.trim();
  if (!value) return false;
  if (value.startsWith("/")) return value.length > 1 && !value.startsWith("//");
  return /^https?:\/\//i.test(value);
}
