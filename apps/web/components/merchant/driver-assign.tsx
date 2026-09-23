"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  assignDriverAction,
  transferDriverAction,
} from "@/server/actions/deliveries";
import { ErrorBanner } from "@/components/shared/error-banner";
import { cn } from "@/lib/utils";
import { formatOfflineReason } from "@/lib/drivers/status";
import { canTransferDelivery } from "@/lib/deliveries/statuses";
import type { DriverRow } from "@/server/queries/drivers";
import { MERCHANT_ASSIGN_DRIVER_STATUSES } from "@/lib/orders/statuses";

export type MerchantDeliveryInfo = {
  driverId: string;
  driverName: string | null;
  status: string;
  driverIsOnline: boolean | null;
};

export function MerchantDriverAssign({
  locale,
  orderId,
  orderStatus,
  drivers,
  hasDelivery,
  delivery,
  skipRefresh,
}: {
  locale: string;
  orderId: string;
  orderStatus: string;
  drivers: DriverRow[];
  hasDelivery: boolean;
  delivery?: MerchantDeliveryInfo | null;
  skipRefresh?: boolean;
}) {
  const isAr = locale === "ar";

  const sortedDrivers = useMemo(
    () =>
      [...drivers].sort((a, b) => {
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        if (a.orders_in_hand !== b.orders_in_hand)
          return a.orders_in_hand - b.orders_in_hand;
        return a.full_name.localeCompare(b.full_name);
      }),
    [drivers]
  );

  const canTransfer =
    delivery != null &&
    canTransferDelivery(delivery.status as never) &&
    delivery.driverIsOnline === false;

  const transferCandidates = useMemo(() => {
    if (!canTransfer || !delivery) return [];
    return sortedDrivers.filter(
      (d) => d.id !== delivery.driverId && d.is_online
    );
  }, [canTransfer, delivery, sortedDrivers]);

  const recommendedId = useMemo(() => {
    const pool = canTransfer ? transferCandidates : sortedDrivers.filter((d) => d.is_online);
    return pool.length > 0 ? pool[0].id : "";
  }, [canTransfer, sortedDrivers, transferCandidates]);

  const [driverId, setDriverId] = useState(recommendedId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [done, setDone] = useState(hasDelivery && !canTransfer);

  const canAssign =
    MERCHANT_ASSIGN_DRIVER_STATUSES.includes(orderStatus as never) &&
    !done &&
    !hasDelivery;

  async function handleAssign() {
    if (!driverId) return;
    setLoading(true);
    setError(null);
    const result = await assignDriverAction(locale, orderId, driverId);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    setDone(true);
    setLoading(false);
    if (!skipRefresh) router.refresh();
  }

  async function handleTransfer() {
    if (!driverId) return;
    setLoading(true);
    setError(null);
    const result = await transferDriverAction(locale, orderId, driverId);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    setLoading(false);
    if (!skipRefresh) router.refresh();
  }

  const isTerminal = ["delivered", "cancelled", "rejected"].includes(
    orderStatus
  );

  if (canTransfer) {
    const onlineCount = transferCandidates.length;

    return (
      <Card className="border-status-warn/40 bg-amber-50/40">
        <CardContent className="space-y-3 p-4">
          <div>
            <p className="font-bold text-ink">
              {isAr ? "نقل إلى سائق متصل" : "Transfer to online driver"}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {isAr
                ? `السائق الحالي (${delivery?.driverName ?? "—"}) غير متصل. انقل الطلب إلى سائق متصل.`
                : `Current driver (${delivery?.driverName ?? "—"}) is offline. Move this order to an online driver.`}
            </p>
          </div>

          {transferCandidates.length === 0 ? (
            <p className="text-sm text-status-warn">
              {isAr
                ? "لا يوجد سائق متصل آخر متاح للنقل."
                : "No other online drivers available to transfer to."}
            </p>
          ) : (
            <>
              <p className="text-sm text-ink-muted">
                {isAr
                  ? `${onlineCount} سائق متصل متاح`
                  : `${onlineCount} online driver${onlineCount === 1 ? "" : "s"} available`}
              </p>

              <ul className="space-y-2" role="radiogroup">
                {transferCandidates.map((d) => (
                  <DriverOptionRow
                    key={d.id}
                    driver={d}
                    selected={d.id === driverId}
                    recommended={d.id === recommendedId}
                    isAr={isAr}
                    onSelect={() => setDriverId(d.id)}
                  />
                ))}
              </ul>

              <Button
                fullWidth
                size="lg"
                disabled={loading || !driverId}
                onClick={handleTransfer}
              >
                {loading
                  ? isAr
                    ? "جاري النقل…"
                    : "Transferring…"
                  : isAr
                    ? "نقل الطلب"
                    : "Transfer order"}
              </Button>
            </>
          )}
          {error && <ErrorBanner message={error} />}
        </CardContent>
      </Card>
    );
  }

  if (hasDelivery || done) {
    if (isTerminal) return null;
    return (
      <Card className="border-brand-light bg-brand-light/20">
        <CardContent className="p-4 text-sm">
          {isAr ? "تم تعيين سائق لهذا الطلب." : "Driver assigned to this order."}
        </CardContent>
      </Card>
    );
  }

  if (!canAssign) {
    if (
      orderStatus === "accepted" &&
      !hasDelivery &&
      !done &&
      !isTerminal
    ) {
      return (
        <Card className="border-status-warn/40 bg-amber-50/40">
          <CardContent className="p-4 text-sm font-medium text-ink-muted">
            {isAr
              ? "اضغط «قيد التحضير» لبدء التحضير، ثم يمكنك تعيين سائق."
              : "Tap “Preparing” to start preparation, then you can assign a driver."}
          </CardContent>
        </Card>
      );
    }
    return null;
  }

  const onlineCount = sortedDrivers.filter((d) => d.is_online).length;

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <p className="font-bold">{isAr ? "تعيين سائق" : "Assign a driver"}</p>
          {sortedDrivers.length > 0 && (
            <span className="text-xs text-ink-muted">
              {isAr
                ? `${onlineCount} متصل من ${sortedDrivers.length}`
                : `${onlineCount} online of ${sortedDrivers.length}`}
            </span>
          )}
        </div>

        {sortedDrivers.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {isAr
              ? "لا يوجد سائق مرتبط بمتجرك."
              : "No drivers linked to your store."}
          </p>
        ) : (
          <>
            <p className="text-sm text-ink-muted">
              {isAr
                ? "اختر سائقاً متصلاً واحداً. يُفضّل اختيار الأقل طلبات قيد التنفيذ."
                : "Choose one online driver. Prefer the one with the fewest orders in hand."}
            </p>

            <ul className="space-y-2" role="radiogroup">
              {sortedDrivers.map((d) => (
                <DriverOptionRow
                  key={d.id}
                  driver={d}
                  selected={d.id === driverId}
                  recommended={d.id === recommendedId}
                  isAr={isAr}
                  disabled={!d.is_online}
                  onSelect={() => d.is_online && setDriverId(d.id)}
                />
              ))}
            </ul>

            {onlineCount === 0 && (
              <p className="text-sm text-status-warn">
                {isAr
                  ? "لا يوجد سائق متصل حالياً. لا يمكن التعيين حتى يتصل سائق."
                  : "No drivers are online right now. You can assign once a driver is online."}
              </p>
            )}

            <Button
              fullWidth
              size="lg"
              disabled={loading || !driverId}
              onClick={handleAssign}
            >
              {loading
                ? isAr
                  ? "جاري التعيين…"
                  : "Assigning…"
                : isAr
                  ? "تعيين السائق المحدد"
                  : "Assign selected driver"}
            </Button>
          </>
        )}
        {error && <ErrorBanner message={error} />}
      </CardContent>
    </Card>
  );
}

function DriverOptionRow({
  driver: d,
  selected,
  recommended,
  isAr,
  disabled = false,
  onSelect,
}: {
  driver: DriverRow;
  selected: boolean;
  recommended: boolean;
  isAr: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const online = d.is_online;
  const offlineReason = !d.is_available
    ? formatOfflineReason(d.unavailable_reason, isAr)
    : null;

  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={disabled}
        title={
          disabled ? (isAr ? "السائق غير متصل" : "Driver is offline") : undefined
        }
        onClick={onSelect}
        className={cn(
          "flex w-full items-center gap-3 rounded-panel border p-3 text-start transition-colors",
          disabled
            ? "cursor-not-allowed border-line bg-surface-alt opacity-60"
            : selected
              ? "border-brand bg-brand-light/30 ring-1 ring-brand"
              : "border-line bg-surface hover:bg-lavender-soft"
        )}
      >
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold",
            selected ? "bg-brand text-white" : "bg-surface-alt text-ink-muted"
          )}
          aria-hidden="true"
        >
          {initials(d.full_name)}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-semibold text-ink">{d.full_name}</span>
            {recommended && (
              <Badge variant="default">
                {isAr ? "الأقل طلبات" : "Fewest orders"}
              </Badge>
            )}
          </span>
          <span className="block truncate text-xs text-ink-muted">{d.phone}</span>
          <span className="mt-0.5 block text-xs font-medium text-ink-muted">
            {ordersInHandLabel(d.orders_in_hand, isAr)}
          </span>
          {offlineReason && (
            <span className="mt-0.5 block text-xs font-medium text-status-warn">
              {offlineReason}
            </span>
          )}
        </span>

        <span className="flex flex-col items-end gap-1">
          <Badge variant={online ? "success" : "muted"}>
            <span
              className={cn(
                "me-1 inline-block h-1.5 w-1.5 rounded-full",
                online ? "bg-status-ok" : "bg-ink-muted"
              )}
              aria-hidden="true"
            />
            {online
              ? isAr
                ? "متصل"
                : "Online"
              : isAr
                ? "غير متصل"
                : "Offline"}
          </Badge>
          <span
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-full border-2",
              selected ? "border-brand" : "border-line"
            )}
            aria-hidden="true"
          >
            {selected && (
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

function ordersInHandLabel(count: number, isAr: boolean) {
  if (isAr) {
    return count === 0
      ? "لا توجد طلبات قيد التنفيذ"
      : `${count} طلب قيد التنفيذ`;
  }
  return count === 0
    ? "No orders in hand"
    : `${count} order${count === 1 ? "" : "s"} in hand`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
