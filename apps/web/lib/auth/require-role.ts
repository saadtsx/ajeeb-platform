import { redirect } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { ROLE_HOME_PATH, type UserRole } from "./roles";
import { getSessionUser } from "./get-session";

export async function requireRole(
  allowedRoles: UserRole[],
  locale: Locale,
  options?: { returnTo?: string }
) {
  const user = await getSessionUser();

  if (!user) {
    const returnTo = options?.returnTo;
    const qs =
      returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")
        ? `?returnTo=${encodeURIComponent(returnTo)}`
        : "";
    redirect(`/${locale}/auth/login${qs}`);
  }

  if (!allowedRoles.includes(user.role)) {
    redirect(`/${locale}${ROLE_HOME_PATH[user.role]}`);
  }

  return user;
}
