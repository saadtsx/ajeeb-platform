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
import Link from "next/link";
import { useMerchantOrdersRealtime } from "@/lib/realtime/hooks";

type Row = Record<string, unknown>;
type ChangeHandler = (row: Row, oldRow?: Row) => void;

type MerchantOrdersListener = {
  onInsert?: (row: Row) => void;
  onUpdate?: ChangeHandler;
};

type MerchantOrdersRealtimeContextValue = {
  register: (listener: MerchantOrdersListener) => () => void;
};

const MerchantOrdersRealtimeContext =
  createContext<MerchantOrdersRealtimeContextValue | null>(null);

/** Subscribe to merchant order INSERT/UPDATE events (one shared realtime channel). */
export function useMerchantOrdersLiveHandlers(handlers: MerchantOrdersListener) {
  const ctx = useContext(MerchantOrdersRealtimeContext);
  if (!ctx) {
    throw new Error(
      "useMerchantOrdersLiveHandlers requires MerchantOrdersRealtimeProvider"
    );
  }

  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    return ctx.register({
      onInsert: (row) => handlersRef.current.onInsert?.(row),
      onUpdate: (row, old) => handlersRef.current.onUpdate?.(row, old),
    });
  }, [ctx]);
}

export function MerchantOrdersRealtimeProvider({
  merchantId,
  locale,
  children,
}: {
  merchantId: string;
  locale: string;
  children: ReactNode;
}) {
  const listenersRef = useRef(new Set<MerchantOrdersListener>());
  const [incoming, setIncoming] = useState<{
    orderId: string;
    orderNumber: string;
  } | null>(null);

  const register = useCallback((listener: MerchantOrdersListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  useMerchantOrdersRealtime(merchantId, {
    onInsert: (row) => {
      const orderId = typeof row.id === "string" ? row.id : "";
      const orderNumber =
        typeof row.order_number === "string" ? row.order_number : "";
      if (orderId) {
        setIncoming({ orderId, orderNumber });
      }
      for (const listener of listenersRef.current) {
        listener.onInsert?.(row);
      }
    },
    onUpdate: (row, old) => {
      for (const listener of listenersRef.current) {
        listener.onUpdate?.(row, old);
      }
    },
  });

  const ar = locale === "ar";

  return (
    <MerchantOrdersRealtimeContext.Provider value={{ register }}>
      {incoming && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex justify-center px-3">
          <Link
            href={`/${locale}/merchant/orders/${incoming.orderId}`}
            onClick={() => setIncoming(null)}
            className="pointer-events-auto flex max-w-lg items-center gap-3 rounded-2xl bg-ajeeb px-4 py-3 text-sm font-bold text-white shadow-lg"
          >
            <span>
              {ar ? "طلب جديد وصل" : "New order received"}
              {incoming.orderNumber ? ` · ${incoming.orderNumber}` : ""}
            </span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
              {ar ? "فتح" : "Open"}
            </span>
          </Link>
        </div>
      )}
      {children}
    </MerchantOrdersRealtimeContext.Provider>
  );
}
