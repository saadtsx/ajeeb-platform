"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useDeliveryForOrderRealtime } from "@/lib/realtime/hooks";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";

type DriverDeliveryLiveContextValue = {
  status: DeliveryStatus;
  setStatus: (status: DeliveryStatus) => void;
  revision: number;
};

const DriverDeliveryLiveContext =
  createContext<DriverDeliveryLiveContextValue | null>(null);

export function useDriverDeliveryLive() {
  const ctx = useContext(DriverDeliveryLiveContext);
  if (!ctx) {
    throw new Error("useDriverDeliveryLive requires DriverDeliveryLiveProvider");
  }
  return ctx;
}

export function DriverDeliveryLiveProvider({
  orderId,
  initialStatus,
  children,
}: {
  orderId: string;
  initialStatus: DeliveryStatus;
  children: ReactNode;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [revision, setRevision] = useState(0);

  const bump = useCallback(() => setRevision((r) => r + 1), []);

  useDeliveryForOrderRealtime(orderId, {
    onUpdate: (row) => {
      const next = row.status as DeliveryStatus;
      setStatus((prev) => {
        if (prev !== next) bump();
        return next;
      });
    },
    onInsert: (row) => {
      setStatus(row.status as DeliveryStatus);
      bump();
    },
  });

  return (
    <DriverDeliveryLiveContext.Provider value={{ status, setStatus, revision }}>
      {children}
    </DriverDeliveryLiveContext.Provider>
  );
}
