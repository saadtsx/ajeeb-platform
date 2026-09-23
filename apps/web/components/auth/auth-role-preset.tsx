"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AuthRoleTab } from "@/lib/auth/auth-ui-copy";
import { useAuthRole } from "./auth-role-context";

function pathForRole(locale: string, role: AuthRoleTab): string {
  if (role === "merchant") return `/${locale}/auth/register/merchant`;
  return `/${locale}/auth/login`;
}

/** Keep register pages aligned with the selected role tile. */
export function AuthRolePreset({
  role,
  locale,
}: {
  role: AuthRoleTab;
  locale?: string;
}) {
  const router = useRouter();
  const { role: selected, setRole } = useAuthRole();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setRole(role);
    setReady(true);
  }, [role, setRole]);

  useEffect(() => {
    if (!ready || !locale || selected === role) return;
    router.push(pathForRole(locale, selected));
  }, [locale, role, selected, router, ready]);

  return null;
}
