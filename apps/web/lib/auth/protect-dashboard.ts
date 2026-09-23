import { redirect } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { getSessionUser, type SessionUser } from "./get-session";
import { getRequestPathname } from "./request-path";
import type { UserRole } from "./roles";

export type DashboardLayoutAccess =
  | { allowed: true; user: SessionUser }
  | { allowed: false; user: SessionUser; returnTo: string };

export async function protectDashboardLayout(
  locale: Locale,
  allowedRoles: UserRole[],
  fallbackReturnTo: string,
  options?: { loginPath?: string }
): Promise<DashboardLayoutAccess> {
  const returnTo = (await getRequestPathname()) ?? fallbackReturnTo;
  const user = await getSessionUser();

  if (!user) {
    const loginPath = options?.loginPath ?? `/${locale}/auth/login`;
    redirect(`${loginPath}?returnTo=${encodeURIComponent(returnTo)}`);
  }

  if (!allowedRoles.includes(user.role)) {
    return { allowed: false, user, returnTo };
  }

  return { allowed: true, user };
}
