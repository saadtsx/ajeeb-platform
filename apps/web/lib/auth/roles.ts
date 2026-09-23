export const USER_ROLES = ["customer", "merchant", "driver", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  customer: "/",
  merchant: "/merchant",
  driver: "/driver",
  admin: "/admin",
};

export function isUserRole(value: string): value is UserRole {
  return USER_ROLES.includes(value as UserRole);
}
