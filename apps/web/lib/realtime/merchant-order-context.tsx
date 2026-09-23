"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  useDeliveryForOrderRealtime,
  useOrderRealtime,
} from "@/lib/realtime/hooks";
import { fetchMerchantDeliveryForOrder } from "@/lib/realtime/client-queries";
import type { MerchantDeliverySnapshot } from "@/lib/realtime/types";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";

type MerchantOrderLiveContextValue = {
  status: string;
  setStatus: (status: string) => void;
  delivery: MerchantDeliverySnapshot | null;
  statusRevision: number;
};

const MerchantOrderLiveContext =
  createContext<MerchantOrderLiveContextValue | null>(null);

export function useMerchantOrderLive() {
  const ctx = useContext(MerchantOrderLiveContext);
  if (!ctx) {
    throw new Error("useMerchantOrderLive requires MerchantOrderLiveProvider");
  }
  return ctx;
}

export function MerchantOrderLiveProvider({
  orderId,
  initialStatus,
  initialDelivery,
  children,
}: {
  orderId: string;
  initialStatus: string;
  initialDelivery: MerchantDeliverySnapshot | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [delivery, setDelivery] = useState(initialDelivery);
  const [statusRevision, setStatusRevision] = useState(0);

  const bumpStatus = useCallback(() => {
    setStatusRevision((r) => r + 1);
  }, []);

  const refreshPage = useCallback(() => {
    router.refresh();
  }, [router]);

  const applyDeliveryRow = useCallback((row: Record<string, unknown>) => {
    const driver = row.drivers as { full_name?: string; phone?: string } | null;
    setDelivery({
      id: row.id as string,
      status: row.status as DeliveryStatus,
      driverName: driver?.full_name ?? null,
      driverPhone: driver?.phone ?? null,
      deliveredAt: (row.delivered_at as string | null) ?? null,
      proofImageUrl: null,
    });
  }, []);

  useOrderRealtime(orderId, {
    onOrderUpdate: (row) => {
      const next = row.status as string;
      setStatus((prev) => {
        if (prev !== next) bumpStatus();
        return next;
      });
      refreshPage();
    },
    onMessageInsert: refreshPage,
    onChangeRequestInsert: refreshPage,
    onChangeRequestUpdate: refreshPage,
    onOrderItemInsert: refreshPage,
    onOrderItemUpdate: refreshPage,
    onOrderItemDelete: refreshPage,
  });

  useDeliveryForOrderRealtime(orderId, {
    onInsert: async () => {
      const row = await fetchMerchantDeliveryForOrder(orderId);
      if (row) {
        applyDeliveryRow(row as Record<string, unknown>);
        bumpStatus();
      }
    },
    onUpdate: (row) => {
      setDelivery((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: row.status as DeliveryStatus,
          deliveredAt: (row.delivered_at as string | null) ?? prev.deliveredAt,
        };
      });
      bumpStatus();
    },
  });

  return (
    <MerchantOrderLiveContext.Provider
      value={{ status, setStatus, delivery, statusRevision }}
    >
      {children}
    </MerchantOrderLiveContext.Provider>
  );
}
