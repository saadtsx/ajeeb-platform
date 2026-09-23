"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { AuthRoleTab } from "@/lib/auth/auth-ui-copy";

type AuthRoleContextValue = {
  role: AuthRoleTab;
  setRole: (role: AuthRoleTab) => void;
};

const AuthRoleContext = createContext<AuthRoleContextValue | null>(null);

function roleFromPath(pathname: string | null): AuthRoleTab {
  if (!pathname) return "customer";
  if (pathname.includes("register/merchant")) return "merchant";
  if (pathname.includes("register/driver")) return "driver";
  return "customer";
}

export function AuthRoleProvider({
  children,
  initialRole = "customer",
}: {
  children: ReactNode;
  initialRole?: AuthRoleTab;
}) {
  const pathname = usePathname();
  const [role, setRole] = useState<AuthRoleTab>(
    () => roleFromPath(pathname) || initialRole
  );

  useEffect(() => {
    if (pathname.includes("register/merchant")) setRole("merchant");
    else if (pathname.includes("register/driver")) setRole("driver");
  }, [pathname]);

  const value = useMemo(() => ({ role, setRole }), [role]);
  return (
    <AuthRoleContext.Provider value={value}>{children}</AuthRoleContext.Provider>
  );
}

export function useAuthRole(): AuthRoleContextValue {
  const ctx = useContext(AuthRoleContext);
  if (!ctx) {
    throw new Error("useAuthRole must be used within AuthRoleProvider");
  }
  return ctx;
}
