"use client";

import {
  AuthRoleCustomerIcon,
  AuthRoleDriverIcon,
  AuthRoleMerchantIcon,
} from "@/components/ajeeb/icons";
import {
  authRoleQuestion,
  authRoleSegmentLabel,
  type AuthRoleTab,
} from "@/lib/auth/auth-ui-copy";
import { useAuthRole } from "./auth-role-context";

const ROLES: AuthRoleTab[] = ["customer", "merchant", "driver"];

function RoleIcon({
  role,
  active,
  muted,
}: {
  role: AuthRoleTab;
  active: boolean;
  muted?: boolean;
}) {
  const cls = `h-8 w-8 shrink-0 ${
    active ? "text-white" : muted ? "text-ajeeb-muted" : "text-ajeeb"
  }`;
  if (role === "merchant") return <AuthRoleMerchantIcon className={cls} />;
  if (role === "driver") return <AuthRoleDriverIcon className={cls} />;
  return <AuthRoleCustomerIcon className={cls} />;
}

export function AuthRoleSegment({
  locale,
  checkout = false,
}: {
  locale: string;
  checkout?: boolean;
}) {
  const ar = locale === "ar";
  const { role, setRole } = useAuthRole();

  function move(delta: number) {
    const index = ROLES.indexOf(role);
    return ROLES[(index + delta + ROLES.length) % ROLES.length];
  }

  const questionId = "auth-role-question";

  return (
    <div className="mt-5">
      <p id={questionId} className="text-sm font-bold text-ajeeb-text">
        {authRoleQuestion(ar, checkout)}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={questionId}
        onKeyDown={(event) => {
          const horizontal =
            event.key === "ArrowLeft" || event.key === "ArrowRight";
          const vertical =
            event.key === "ArrowUp" || event.key === "ArrowDown";
          if (!horizontal && !vertical) return;
          event.preventDefault();
          const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
          const visualForward = ar && horizontal ? !forward : forward;
          const next = move(visualForward ? 1 : -1);
          setRole(next);
          const group = event.currentTarget;
          queueMicrotask(() => {
            group
              .querySelector<HTMLButtonElement>(`[data-auth-role="${next}"]`)
              ?.focus();
          });
        }}
        className="mt-3 grid grid-cols-3 gap-2"
      >
        {ROLES.map((item) => {
          const active = role === item;
          const quiet = checkout && item !== "customer" && !active;
          return (
            <button
              key={item}
              type="button"
              role="radio"
              data-auth-role={item}
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setRole(item)}
              className={`touch-manipulation flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb focus-visible:ring-offset-2 ${
                active
                  ? "border-ajeeb bg-ajeeb text-white"
                  : quiet
                    ? "border-ajeeb-border/60 bg-ajeeb-lavender/40 text-ajeeb-muted"
                    : "border-ajeeb-border/80 bg-white text-ajeeb-text [@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb/40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/60"
              }`}
            >
              <RoleIcon role={item} active={active} muted={quiet} />
              <span className="text-[11px] font-bold leading-snug">
                {authRoleSegmentLabel(item, ar)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
