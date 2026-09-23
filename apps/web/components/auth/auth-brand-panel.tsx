"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  AuthRoleCustomerIcon,
  AuthRoleDriverIcon,
  AuthRoleMerchantIcon,
  CashIcon,
  PinIcon,
  StoreIcon,
  OrdersIcon,
  BicycleIcon,
  CartIcon,
} from "@/components/ajeeb/icons";
import {
  AUTH_PLATFORM_TAGLINE,
  authBrandPanelCopy,
  type AuthRoleTab,
} from "@/lib/auth/auth-ui-copy";
import { useAuthRole } from "./auth-role-context";

function PanelRoleIcon({ role }: { role: AuthRoleTab }) {
  const cls = "h-8 w-8 text-white";
  if (role === "merchant") return <AuthRoleMerchantIcon className={cls} />;
  if (role === "driver") return <AuthRoleDriverIcon className={cls} />;
  return <AuthRoleCustomerIcon className={cls} />;
}

function CapabilityIcon({
  role,
  index,
}: {
  role: AuthRoleTab;
  index: number;
}) {
  const cls = "h-4 w-4 shrink-0 text-white/80";
  if (role === "merchant") {
    if (index === 0) return <OrdersIcon className={cls} />;
    if (index === 1) return <StoreIcon className={cls} />;
    return <StoreIcon className={cls} />;
  }
  if (role === "driver") {
    if (index === 0) return <BicycleIcon className={cls} />;
    if (index === 1) return <OrdersIcon className={cls} />;
    return <AuthRoleDriverIcon className={cls} />;
  }
  if (index === 0) return <PinIcon className={cls} />;
  if (index === 1) return <CashIcon className={cls} />;
  return <CartIcon className={cls} />;
}

function BrandPanelFromQuery({ locale }: { locale: string }) {
  const searchParams = useSearchParams();
  const checkout = (searchParams.get("returnTo") ?? "").includes("/checkout");
  return <BrandPanelBody locale={locale} checkout={checkout} />;
}

export function AuthBrandPanel({ locale }: { locale: string }) {
  return (
    <Suspense fallback={<BrandPanelBody locale={locale} checkout={false} />}>
      <BrandPanelFromQuery locale={locale} />
    </Suspense>
  );
}

function BrandPanelBody({
  locale,
  checkout,
}: {
  locale: string;
  checkout: boolean;
}) {
  const ar = locale === "ar";
  const { role } = useAuthRole();
  const copy = authBrandPanelCopy(role, ar, checkout);
  const tagline = ar ? AUTH_PLATFORM_TAGLINE.ar : AUTH_PLATFORM_TAGLINE.en;

  return (
    <section className="relative hidden items-center justify-center overflow-hidden bg-ajeeb-deep lg:flex">
      <div
        className="pointer-events-none absolute -start-16 -top-16 h-64 w-64 rounded-full bg-ajeeb/30"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-20 end-0 h-72 w-72 rounded-full bg-white/5"
        aria-hidden
      />
      <div className="relative z-10 w-full max-w-md px-10 py-12 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">
          {tagline}
        </p>
        <div className="mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
          <PanelRoleIcon role={role} />
        </div>
        <h2 className="mt-5 text-3xl font-extrabold leading-snug">{copy.title}</h2>
        <p className="mt-3 text-sm font-medium leading-relaxed text-white/80">
          {copy.body}
        </p>
        <ul className="mt-8 space-y-4">
          {copy.capabilities.map((item, index) => (
            <li key={item.title} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <CapabilityIcon role={role} index={index} />
              </span>
              <span>
                <span className="block text-sm font-bold">{item.title}</span>
                <span className="mt-0.5 block text-xs font-medium leading-relaxed text-white/70">
                  {item.body}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-10 inline-flex rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/85">
          {ar ? "الوجهة" : "Destination"} · {copy.destination}
        </p>
      </div>
    </section>
  );
}
