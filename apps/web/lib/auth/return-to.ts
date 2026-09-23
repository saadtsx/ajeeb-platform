import { ROLE_HOME_PATH, type UserRole } from "./roles";

export function safeReturnToPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

/** Second path segment after locale, e.g. /en/merchant → merchant */
export function getRouteArea(path: string): string | null {
  const parts = path.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  return parts[1] ?? null;
}

export function adminLoginPath(locale: string): string {
  return `/${locale}/admin/login`;
}

/** Staff return paths use the admin login; everyone else uses the public login. */
export function loginPathForReturnTo(
  locale: string,
  returnTo?: string | null
): string {
  const safe = safeReturnToPath(returnTo);
  if (safe && getRouteArea(safe) === "admin") {
    return adminLoginPath(locale);
  }
  return `/${locale}/auth/login`;
}

export function roleCanAccessPath(role: UserRole, path: string): boolean {
  const area = getRouteArea(path);
  if (area === "merchant") return role === "merchant";
  if (area === "driver") return role === "driver";
  if (area === "admin") return role === "admin";
  if (role === "customer") {
    return (
      area !== "merchant" &&
      area !== "driver" &&
      area !== "admin"
    );
  }
  return false;
}

export function resolveAuthRedirectPath(
  locale: string,
  role: string,
  returnTo?: string | null
): string {
  const safe = safeReturnToPath(returnTo ?? null);
  if (safe && roleCanAccessPath(role as UserRole, safe)) {
    return safe;
  }
  const path = ROLE_HOME_PATH[role as keyof typeof ROLE_HOME_PATH] ?? "/";
  if (path === "/" || path === "") {
    return `/${locale}`;
  }
  return `/${locale}${path}`;
}
