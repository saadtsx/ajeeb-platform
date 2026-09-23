"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { signOutAction } from "@/server/actions/auth";

function signOutFormData(signOutTo?: "admin") {
  if (signOutTo !== "admin") return undefined;
  const formData = new FormData();
  formData.set("signOutTo", "admin");
  return formData;
}

export async function completeSignOut(
  locale: string,
  router: { push: (path: string) => void },
  options?: { signOutTo?: "admin" }
) {
  const result = await signOutAction(locale, signOutFormData(options?.signOutTo));
  router.push(result.redirectTo);
}

export function SignOutButton({
  locale,
  signOutTo,
  className,
  children,
}: {
  locale: string;
  signOutTo?: "admin";
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => {
        start(() => {
          void completeSignOut(locale, router, { signOutTo }).catch(() => {
            // Navigation errors are rare; sign-out already cleared the session.
          });
        });
      }}
    >
      {children}
    </button>
  );
}
