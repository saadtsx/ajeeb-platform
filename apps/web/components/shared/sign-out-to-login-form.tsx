"use client";

import { useRouter } from "next/navigation";
import { signOutToLoginAction } from "@/server/actions/auth";

export function SignOutToLoginForm({
  locale,
  returnTo,
  className,
  children,
}: {
  locale: string;
  returnTo: string;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <form
      action={async (formData) => {
        const result = await signOutToLoginAction(formData);
        router.push(result.redirectTo);
      }}
      className={className}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {children}
    </form>
  );
}
