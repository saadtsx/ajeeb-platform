"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CheckIcon, PinIcon } from "@/components/ajeeb/icons";
import { homeCard } from "@/lib/home-layout";
import { setSelectedAddressId, getSelectedAddressId } from "@/lib/selected-address";
import { setDefaultAddressAction } from "@/server/actions/addresses";
import type { CustomerAddressRow } from "@/server/queries/addresses";
import { cn } from "@/lib/utils";

function withAddressId(path: string, addressId: string) {
  const [pathname, search = ""] = path.split("?");
  const params = new URLSearchParams(search);
  params.set("addressId", addressId);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function isSafeReturnTo(value: string | undefined): value is string {
  return Boolean(value && value.startsWith("/") && !value.startsWith("//"));
}

const actionBtn =
  "inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full px-4 py-2 text-xs font-bold transition-colors";

export function AddressList({
  locale,
  addresses,
  selectable,
  returnTo,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  selectable?: boolean;
  /** When set, selecting an address resumes this path instead of Home. */
  returnTo?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const [activeId, setActiveId] = useState<string | null>(null);
  const showManage = selectable && !pathname.includes("/addresses");

  useEffect(() => {
    setActiveId(getSelectedAddressId());
  }, [addresses]);

  async function selectAddress(id: string) {
    setSelectedAddressId(id);
    setActiveId(id);
    if (isSafeReturnTo(returnTo)) {
      window.location.assign(withAddressId(returnTo, id));
      return;
    }
    router.push(`/${locale}?addressId=${id}`);
  }

  async function makeDefault(id: string) {
    await setDefaultAddressAction(locale, id);
    setSelectedAddressId(id);
    setActiveId(id);
    router.refresh();
  }

  if (!addresses.length) {
    return (
      <div className={`${homeCard} px-5 py-8 text-center`}>
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-ajeeb-lavender text-ajeeb">
          <PinIcon className="h-6 w-6" />
        </span>
        <p className="text-sm font-extrabold text-ajeeb-text">
          {ar ? "لا توجد عناوين محفوظة" : "No saved addresses"}
        </p>
        <p className="mt-1 text-xs font-medium text-ajeeb-muted">
          {ar
            ? "أضف عنواناً من الخريطة لاستخدامه في التسوق والدفع."
            : "Add an address from the map to use it for shopping and checkout."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {addresses.map((addr) => {
        const selected = activeId === addr.id;
        return (
          <div
            key={addr.id}
            className={cn(
              `${homeCard} p-4`,
              selected && "border-ajeeb/40 ring-2 ring-ajeeb/15"
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                  selected || addr.is_default
                    ? "bg-ajeeb text-white"
                    : "bg-ajeeb-lavender text-ajeeb"
                )}
                aria-hidden
              >
                {selected ? (
                  <CheckIcon className="h-5 w-5" />
                ) : (
                  <PinIcon className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm font-extrabold text-ajeeb-text">
                    {addr.label}
                  </strong>
                  {addr.is_default && (
                    <span className="rounded-full bg-ajeeb-lavender px-2 py-0.5 text-[10px] font-bold text-ajeeb">
                      {ar ? "افتراضي" : "Default"}
                    </span>
                  )}
                  {selected && (
                    <span className="rounded-full bg-ajeeb/10 px-2 py-0.5 text-[10px] font-bold text-ajeeb">
                      {ar ? "محدد" : "Selected"}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-medium leading-snug text-ajeeb-text">
                  {addr.address_line}
                </p>
                {addr.city && (
                  <p className="mt-0.5 text-xs font-medium text-ajeeb-muted">
                    {addr.city}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {selectable && (
                <button
                  type="button"
                  onClick={() => selectAddress(addr.id)}
                  className={cn(
                    actionBtn,
                    selected
                      ? "bg-ajeeb-lavender text-ajeeb"
                      : "bg-ajeeb text-white [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep"
                  )}
                >
                  {isSafeReturnTo(returnTo) && returnTo.includes("/checkout")
                    ? selected
                      ? ar
                        ? "متابعة الطلب"
                        : "Continue checkout"
                      : ar
                        ? "استخدم هذا العنوان"
                        : "Use this address"
                    : selected
                      ? ar
                        ? "التسوق من هنا"
                        : "Shopping here"
                      : ar
                        ? "تسوق بهذا العنوان"
                        : "Shop with this address"}
                </button>
              )}
              {!addr.is_default && (
                <button
                  type="button"
                  onClick={() => makeDefault(addr.id)}
                  className={`${actionBtn} border border-ajeeb-border bg-white text-ajeeb-text [@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb`}
                >
                  {ar ? "تعيين كافتراضي" : "Set as default"}
                </button>
              )}
            </div>
          </div>
        );
      })}
      {showManage && (
        <Link
          href={`/${locale}/addresses`}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full py-2 text-center text-xs font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender"
        >
          {ar ? "إدارة كل العناوين" : "Manage all addresses"}
        </Link>
      )}
    </div>
  );
}
