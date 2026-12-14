"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useOrderRealtime } from "@/lib/realtime/hooks";
import type {
  CustomerDriverContact,
  CustomerDriverLoadState,
  HistoryEntry,
} from "@/lib/realtime/types";
import {
  applyCustomerDriverSyncResult,
  isDriverCardVisible,
  shouldSyncDriverAfterOrderEvent,
} from "@/lib/realtime/customer-driver-sync";
import { fetchCustomerOrderDetailForReconcile } from "@/lib/realtime/client-queries";
import {
  isSameOrNewerTimestamp,
  mergeHistoryEntries,
} from "@/lib/realtime/reconcile";
import { getCustomerOrderDriverContactAction } from "@/server/actions/customer-order-driver";
import { OrderTimeline, type TimelineActivity } from "@/components/customer/order-timeline";
import { BicycleIcon, CloseIcon, PhoneIcon } from "@/components/ajeeb/icons";
import { LottiePlayer } from "@/components/shared/lottie-player";
import { homeCard } from "@/lib/home-layout";
import { cn } from "@/lib/utils";
import {
  formatCustomerOrderStatus,
  formatCustomerOrderStatusDescription,
  orderStatusBadgeClass,
} from "@/lib/orders/display";
import {
  ACTIVE_ORDER_STATUSES,
  isCustomerDriverContactVisible,
} from "@/lib/orders/statuses";

type CustomerOrderLiveContextValue = {
  status: string;
  history: HistoryEntry[];
  highlightStatus: string | null;
  statusRevision: number;
  driver: CustomerDriverContact | null;
  driverLoadState: CustomerDriverLoadState;
};

const CustomerOrderLiveContext =
  createContext<CustomerOrderLiveContextValue | null>(null);

function useCustomerOrderLive() {
  const ctx = useContext(CustomerOrderLiveContext);
  if (!ctx) {
    throw new Error(
      "CustomerOrderLiveStatus/Timeline require CustomerOrderLiveProvider"
    );
  }
  return ctx;
}

function initialDriverLoadState(
  initialDriverId: string | null,
  initialDriver: CustomerDriverContact | null,
  initialStatus: string
): CustomerDriverLoadState {
  if (!initialDriverId || !isCustomerDriverContactVisible(initialStatus)) {
    return "NO_DRIVER";
  }
  if (initialDriver?.full_name) {
    return "DRIVER_AVAILABLE";
  }
  return "DRIVER_UNAVAILABLE";
}

/** One realtime channel per order — shared by status badge, timeline, and driver card. */
export function CustomerOrderLiveProvider({
  orderId,
  initialStatus,
  initialUpdatedAt,
  initialHistory,
  initialDriverId = null,
  initialDriver = null,
  children,
}: {
  orderId: string;
  initialStatus: string;
  initialUpdatedAt: string;
  initialHistory: HistoryEntry[];
  initialDriverId?: string | null;
  initialDriver?: CustomerDriverContact | null;
  children: ReactNode;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [history, setHistory] = useState(initialHistory);
  const [highlightStatus, setHighlightStatus] = useState<string | null>(null);
  const [statusRevision, setStatusRevision] = useState(0);
  const [driver, setDriver] = useState<CustomerDriverContact | null>(
    initialDriver
  );
  const [driverLoadState, setDriverLoadState] = useState<CustomerDriverLoadState>(
    () => initialDriverLoadState(initialDriverId, initialDriver, initialStatus)
  );

  const reconcileGenRef = useRef(0);
  const lastUpdatedAtRef = useRef<string | null>(initialUpdatedAt);
  const mountedRef = useRef(true);
  const driverIdRef = useRef<string | null>(initialDriverId);
  const driverFetchGenerationRef = useRef(0);
  const driverRef = useRef<CustomerDriverContact | null>(initialDriver);
  const driverLoadStateRef = useRef<CustomerDriverLoadState>(
    initialDriverLoadState(initialDriverId, initialDriver, initialStatus)
  );

  driverRef.current = driver;
  driverLoadStateRef.current = driverLoadState;

  const bump = useCallback(() => setStatusRevision((r) => r + 1), []);

  const pulse = useCallback((step: string) => {
    setHighlightStatus(step);
    window.setTimeout(() => setHighlightStatus(null), 550);
  }, []);

  const clearDriverContact = useCallback(() => {
    driverFetchGenerationRef.current += 1;
    driverIdRef.current = null;
    setDriver(null);
    setDriverLoadState("NO_DRIVER");
  }, []);

  const beginDriverLoading = useCallback(() => {
    driverFetchGenerationRef.current += 1;
    setDriver(null);
    setDriverLoadState("DRIVER_LOADING");
  }, []);

  const syncCurrentDriver = useCallback(async () => {
    const generation = ++driverFetchGenerationRef.current;

    try {
      const result = await getCustomerOrderDriverContactAction(orderId);
      if (!mountedRef.current || generation !== driverFetchGenerationRef.current) {
        return;
      }

      const next = applyCustomerDriverSyncResult({
        result,
        generation,
        activeGeneration: driverFetchGenerationRef.current,
        mounted: mountedRef.current,
        currentDriverId: driverIdRef.current,
        currentDriver: driverRef.current,
        currentLoadState: driverLoadStateRef.current,
      });

      if (!next.applied) return;

      driverIdRef.current = next.driverId;
      setDriver(next.driver);
      setDriverLoadState(next.loadState);
    } catch {
      if (!mountedRef.current || generation !== driverFetchGenerationRef.current) {
        return;
      }
      driverIdRef.current = null;
      setDriver(null);
      setDriverLoadState("DRIVER_FETCH_ERROR");
    }
  }, [orderId]);

  const handleDriverIdEvent = useCallback(
    (eventDriverId: string | null) => {
      const action = shouldSyncDriverAfterOrderEvent({
        eventDriverId,
        knownDriverId: driverIdRef.current,
      });

      if (action === "clear") {
        clearDriverContact();
        return;
      }

      if (action === "sync") {
        beginDriverLoading();
        void syncCurrentDriver();
      }
    },
    [beginDriverLoading, clearDriverContact, syncCurrentDriver]
  );

  const reconcileDetail = useCallback(async () => {
    const generation = ++reconcileGenRef.current;
    const snapshot = await fetchCustomerOrderDetailForReconcile(orderId);
    if (!snapshot || !mountedRef.current || generation !== reconcileGenRef.current) {
      return;
    }

    if (
      isSameOrNewerTimestamp(snapshot.updatedAt, lastUpdatedAtRef.current)
    ) {
      setStatus((prev) => {
        if (prev !== snapshot.status) {
          bump();
        }
        return snapshot.status;
      });
      if (snapshot.updatedAt) {
        lastUpdatedAtRef.current = snapshot.updatedAt;
      }
    }

    const incoming: HistoryEntry[] = snapshot.history.map((row) => ({
      status: row.status,
      note: row.note,
      created_at: row.created_at,
    }));

    setHistory((prev) => mergeHistoryEntries(prev, incoming));

    if (!isSameOrNewerTimestamp(snapshot.updatedAt, lastUpdatedAtRef.current)) return;
    if (!isCustomerDriverContactVisible(snapshot.status)) {
      clearDriverContact();
      return;
    }

    if (
      snapshot.driverId !== driverIdRef.current ||
      driverLoadStateRef.current === "NO_DRIVER"
    ) {
      beginDriverLoading();
      void syncCurrentDriver();
    }
  }, [orderId, bump, clearDriverContact, beginDriverLoading, syncCurrentDriver]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      reconcileGenRef.current += 1;
      driverFetchGenerationRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!isCustomerDriverContactVisible(status)) {
      clearDriverContact();
    }
  }, [status, clearDriverContact]);

  useOrderRealtime(orderId, {
    onReady: reconcileDetail,
    onOrderUpdate: (row) => {
      const next = row.status as string;
      const updatedAt = row.updated_at as string | undefined;
      if (!isSameOrNewerTimestamp(updatedAt, lastUpdatedAtRef.current)) return;
      const eventDriverId =
        (row.driver_id as string | null | undefined) ?? null;

      if (updatedAt) {
        lastUpdatedAtRef.current = updatedAt;
      }
      setStatus((prev) => {
        if (prev !== next) {
          bump();
          pulse(next);
        }
        return next;
      });

      handleDriverIdEvent(eventDriverId);
    },
    onHistoryInsert: (row) => {
      const entry: HistoryEntry = {
        status: row.status as string,
        note: (row.note as string | null) ?? null,
        created_at: row.created_at as string,
      };
      setHistory((prev) => {
        const exists = prev.some(
          (h) => h.status === entry.status && h.created_at === entry.created_at
        );
        if (exists) return prev;
        pulse(entry.status);
        return mergeHistoryEntries(prev, [entry]);
      });
    },
  });

  return (
    <CustomerOrderLiveContext.Provider
      value={{
        status,
        history,
        highlightStatus,
        statusRevision,
        driver,
        driverLoadState,
      }}
    >
      {children}
    </CustomerOrderLiveContext.Provider>
  );
}

export function CustomerOrderLiveStatus({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const { status, statusRevision } = useCustomerOrderLive();

  const isActive = ACTIVE_ORDER_STATUSES.includes(
    status as (typeof ACTIVE_ORDER_STATUSES)[number]
  );
  const statusDescription = formatCustomerOrderStatusDescription(status, locale);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-ajeeb-text">
          {ar ? "حالة الطلب" : "Order status"}
        </span>
        <span
          key={statusRevision}
          className={cn(
            "animate-live-badge rounded-full px-3 py-1 text-xs font-bold",
            orderStatusBadgeClass(status)
          )}
        >
          {formatCustomerOrderStatus(status, locale)}
        </span>
      </div>
      {statusDescription && (
        <p className="mt-2 text-xs font-semibold text-ajeeb-text">
          {statusDescription}
        </p>
      )}
      {isActive && (
        <p className="mt-2 text-xs font-medium text-ajeeb">
          {ar
            ? "طلبك قيد التنفيذ — نُحدّث الحالة تلقائياً."
            : "Your order is in progress — status updates live."}
        </p>
      )}
    </>
  );
}

export function CustomerOrderLiveTimeline({
  locale,
  activity = [],
  fallbackCreatedAt = "",
}: {
  locale: string;
  activity?: TimelineActivity[];
  fallbackCreatedAt?: string;
}) {
  const ar = locale === "ar";
  const { status, history, highlightStatus } = useCustomerOrderLive();

  return (
    <>
      <h2 className="mb-3 text-sm font-extrabold text-ajeeb-text">
        {ar ? "الجدول الزمني للطلب" : "Order timeline"}
      </h2>
      <OrderTimeline
        locale={locale}
        currentStatus={status}
        history={history}
        live
        highlightStatus={highlightStatus}
        activity={activity}
        fallbackCreatedAt={fallbackCreatedAt}
      />
    </>
  );
}

function DriverCallConfirmDialog({
  locale,
  open,
  driverName,
  phone,
  onClose,
  onConfirm,
}: {
  locale: string;
  open: boolean;
  driverName: string;
  phone: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const ar = locale === "ar";

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label={ar ? "إغلاق" : "Close"}
        className="absolute inset-0 animate-fade-in-backdrop bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="driver-call-modal-title"
        className="relative z-10 w-full max-w-md animate-slide-up-sheet rounded-t-3xl border border-ajeeb-border/60 bg-white p-6 shadow-2xl sm:rounded-3xl sm:animate-none"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ajeeb-muted transition-colors hover:bg-ajeeb-lavender hover:text-ajeeb-text"
          aria-label={ar ? "إغلاق" : "Close"}
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ajeeb-lavender text-ajeeb">
          <PhoneIcon className="h-6 w-6" />
        </div>

        <h2
          id="driver-call-modal-title"
          className="text-lg font-extrabold text-ajeeb-text md:text-xl"
        >
          {ar ? "الاتصال بالسائق؟" : "Do you want to call the driver?"}
        </h2>
        <p className="mt-2 text-sm font-medium leading-relaxed text-ajeeb-muted">
          {driverName}
        </p>
        <p className="mt-1 text-sm font-bold text-ajeeb" dir="ltr">
          {phone}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onConfirm}
            className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-ajeeb py-3 text-sm font-bold text-white transition-all hover:bg-ajeeb-deep active:scale-[0.98]"
          >
            <PhoneIcon className="h-4 w-4" />
            {ar ? "اتصال" : "Call"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="touch-manipulation w-full rounded-2xl border border-ajeeb-border bg-white py-3 text-sm font-bold text-ajeeb-text transition-colors hover:bg-ajeeb-lavender"
          >
            {ar ? "إلغاء" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CustomerOrderLiveDriverCard({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const { status, driver, driverLoadState } = useCustomerOrderLive();
  const [callConfirmOpen, setCallConfirmOpen] = useState(false);

  if (!isDriverCardVisible(status, driverLoadState)) {
    return null;
  }

  function confirmCall() {
    if (driver?.phone) {
      window.location.href = `tel:${driver.phone}`;
    }
    setCallConfirmOpen(false);
  }

  return (
    <>
      <div className={`${homeCard} p-4`}>
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-extrabold text-ajeeb-text">
            <BicycleIcon className="h-4 w-4 text-ajeeb" />
            {ar ? "سائق التوصيل" : "Delivery driver"}
          </p>
          {driverLoadState === "DRIVER_AVAILABLE" && driver?.phone && (
            <button
              type="button"
              onClick={() => setCallConfirmOpen(true)}
              className="touch-manipulation inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ajeeb-lavender px-3 py-1.5 text-xs font-bold text-ajeeb transition-colors hover:bg-ajeeb/10 active:scale-[0.98]"
            >
              <PhoneIcon className="h-3.5 w-3.5" />
              {ar ? "اتصال" : "Call"}
            </button>
          )}
        </div>
      {driverLoadState === "DRIVER_LOADING" && (
        <div className="mt-3 space-y-2" aria-busy="true">
          <div className="h-4 w-32 animate-pulse rounded bg-ajeeb-lavender" />
          <div className="h-4 w-24 animate-pulse rounded bg-ajeeb-lavender" />
        </div>
      )}
      {driverLoadState === "DRIVER_AVAILABLE" && driver?.full_name && (
        <>
          <LottiePlayer
            path="/lottie/delivery-service.json"
            className="mt-2 h-20 w-full"
          />
          <p className="mt-2 text-sm font-bold text-ajeeb-text">
            {driver.full_name}
          </p>
          {driver.phone && (
            <p className="mt-1 text-sm font-semibold text-ajeeb" dir="ltr">
              {driver.phone}
            </p>
          )}
        </>
      )}
      {driverLoadState === "DRIVER_UNAVAILABLE" && (
        <p className="mt-2 text-sm font-medium text-ajeeb-muted">
          {ar
            ? "تعذر عرض بيانات السائق حالياً."
            : "Driver details aren’t available right now."}
        </p>
      )}
      {driverLoadState === "DRIVER_FETCH_ERROR" && (
        <p className="mt-2 text-sm font-medium text-status-bad">
          {ar
            ? "تعذر تحميل بيانات السائق."
            : "Couldn’t load driver details."}
        </p>
      )}
      </div>

      {driver?.phone && driver.full_name && (
        <DriverCallConfirmDialog
          locale={locale}
          open={callConfirmOpen}
          driverName={driver.full_name}
          phone={driver.phone}
          onClose={() => setCallConfirmOpen(false)}
          onConfirm={confirmCall}
        />
      )}
    </>
  );
}
