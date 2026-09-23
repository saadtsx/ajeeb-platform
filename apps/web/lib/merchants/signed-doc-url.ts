import { isUsableNextImageSrc } from "@/lib/media/image-src";
import { createAdminClient } from "@/lib/supabase/admin";

export { isUsableNextImageSrc };

/** Brand logos are stored as merchant-documents paths, not public URLs. */
export async function resolveMerchantLogoUrl(
  pathOrUrl: string | null | undefined
): Promise<string | null> {
  const value = pathOrUrl?.trim();
  if (!value) return null;
  if (isUsableNextImageSrc(value)) return value;
  return signedMerchantDocUrl(value);
}

export async function signedMerchantDocUrl(
  path: string | null,
  downloadName?: string
): Promise<string | null> {
  if (!path) return null;
  if (isUsableNextImageSrc(path)) return path;
  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("merchant-documents")
    .createSignedUrl(
      path,
      3600,
      downloadName ? { download: downloadName } : undefined
    );
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
