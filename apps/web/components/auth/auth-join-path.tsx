"use client";

import Link from "next/link";
import {
  authJoinAction,
  authJoinHref,
  authJoinPrefix,
} from "@/lib/auth/auth-ui-copy";
import { authLinkCls } from "./auth-field-styles";
import { useAuthRole } from "./auth-role-context";

export function AuthJoinPath({
  locale,
  onCreateShopper,
}: {
  locale: string;
  onCreateShopper: () => void;
}) {
  const ar = locale === "ar";
  const { role } = useAuthRole();
  if (role === "driver") return null;

  const href = authJoinHref(locale, role);
  const actionClass = `${authLinkCls} mt-0.5 inline-flex min-h-11 items-center`;

  return (
    <p className="mt-5 border-t border-ajeeb-border/70 pt-4 text-center">
      <span className="block text-sm font-medium text-ajeeb-muted">
        {authJoinPrefix(ar)}
      </span>
      {href ? (
        <Link href={href} className={actionClass}>
          {authJoinAction(role, ar)}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onCreateShopper}
          className={`${actionClass} bg-transparent`}
        >
          {authJoinAction(role, ar)}
        </button>
      )}
    </p>
  );
}
