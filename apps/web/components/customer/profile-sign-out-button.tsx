"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LogoutIcon } from "@/components/ajeeb/icons";
import { completeSignOut } from "@/components/shared/sign-out-button";
import { ProfileActionButton } from "./profile-action-row";

export function signOutFromClient(locale: string, router: { push: (path: string) => void }) {
  return completeSignOut(locale, router);
}

export function ProfileSignOutButton({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const pendingLabel = ar ? "جاري الخروج…" : "Signing out…";
  const errorLabel = ar
    ? "تعذر تسجيل الخروج. حاول مرة أخرى."
    : "Could not sign out. Try again.";

  return (
    <div>
      <ProfileActionButton
        icon={LogoutIcon}
        title={ar ? "تسجيل الخروج" : "Sign out"}
        pendingLabel={pendingLabel}
        destructive
        disabled={pending}
        onClick={() => {
          if (pending) return;
          setError(null);
          start(() => {
            void signOutFromClient(locale, router).catch(() => {
              setError(errorLabel);
            });
          });
        }}
      />
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {pending ? pendingLabel : error ?? ""}
      </span>
      {error ? (
        <p className="px-4 pb-3 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
