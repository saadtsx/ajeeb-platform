import { headers } from "next/headers";

export async function getRequestPathname(): Promise<string | null> {
  const h = await headers();
  return h.get("x-pathname");
}
