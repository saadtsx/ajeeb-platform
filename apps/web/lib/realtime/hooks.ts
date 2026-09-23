"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  createRealtimePoolManager,
  type BindingConfig,
  type BrowserSupabaseClient,
  type ChangeHandler,
  type RealtimeReadyCallback,
  type Row,
} from "@/lib/realtime/channel-pool";

let browserSupabase: ReturnType<typeof createClient> | null = null;
let poolManager: ReturnType<typeof createRealtimePoolManager> | null = null;

function getSupabase() {
  if (!browserSupabase) {
    browserSupabase = createClient();
  }
  return browserSupabase;
}

function getPoolManager() {
  if (!poolManager) {
    poolManager = createRealtimePoolManager(
      () => getSupabase() as unknown as BrowserSupabaseClient
    );
  }
  return poolManager;
}

/** Single order: status updates + timeline history inserts. */
export function useOrderRealtime(
  orderId: string | null | undefined,
  handlers: {
    onOrderUpdate?: (row: Row) => void;
    onHistoryInsert?: (row: Row) => void;
    onMessageInsert?: (row: Row) => void;
    onChangeRequestInsert?: (row: Row) => void;
    onChangeRequestUpdate?: (row: Row) => void;
    onOrderItemInsert?: (row: Row) => void;
    onOrderItemUpdate?: (row: Row) => void;
    onOrderItemDelete?: (row: Row) => void;
    onReady?: RealtimeReadyCallback;
  }
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!orderId) return;

    const bindings: BindingConfig[] = [
      {
        event: "UPDATE",
        table: "orders",
        filter: `id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onOrderUpdate?.(payload.new as Row);
        },
      },
      {
        event: "INSERT",
        table: "order_status_history",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onHistoryInsert?.(payload.new as Row);
        },
      },
      {
        event: "INSERT",
        table: "order_messages",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onMessageInsert?.(payload.new as Row);
        },
      },
      {
        event: "INSERT",
        table: "order_change_requests",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onChangeRequestInsert?.(payload.new as Row);
          }
        },
      },
      {
        event: "UPDATE",
        table: "order_change_requests",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onChangeRequestUpdate?.(payload.new as Row);
          }
        },
      },
      {
        event: "INSERT",
        table: "order_items",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onOrderItemInsert?.(payload.new as Row);
          }
        },
      },
      {
        event: "UPDATE",
        table: "order_items",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onOrderItemUpdate?.(payload.new as Row);
          }
        },
      },
      {
        event: "DELETE",
        table: "order_items",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.old) {
            handlersRef.current.onOrderItemDelete?.(payload.old as Row);
          }
        },
      },
    ];

    return getPoolManager().subscribe(`order-live-${orderId}`, bindings, {
      onReady: () => handlersRef.current.onReady?.(),
    });
  }, [orderId]);
}

/** Merchant order inbox — new orders and status changes for one store. */
export function useMerchantOrdersRealtime(
  merchantId: string | null | undefined,
  handlers: {
    onInsert?: (row: Row) => void;
    onUpdate?: ChangeHandler;
    onReady?: RealtimeReadyCallback;
  }
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!merchantId) return;

    const bindings: BindingConfig[] = [
      {
        event: "INSERT",
        table: "orders",
        filter: `merchant_id=eq.${merchantId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onInsert?.(payload.new as Row);
        },
      },
      {
        event: "UPDATE",
        table: "orders",
        filter: `merchant_id=eq.${merchantId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onUpdate?.(
              payload.new as Row,
              (payload.old as Row | undefined) ?? undefined
            );
          }
        },
      },
    ];

    return getPoolManager().subscribe(`merchant-orders-${merchantId}`, bindings, {
      onReady: () => handlersRef.current.onReady?.(),
    });
  }, [merchantId]);
}

/** Customer order history list. */
export function useCustomerOrdersRealtime(
  customerId: string | null | undefined,
  handlers: {
    onInsert?: (row: Row) => void;
    onUpdate?: ChangeHandler;
    onReady?: RealtimeReadyCallback;
  }
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!customerId) return;

    const bindings: BindingConfig[] = [
      {
        event: "INSERT",
        table: "orders",
        filter: `customer_id=eq.${customerId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onInsert?.(payload.new as Row);
        },
      },
      {
        event: "UPDATE",
        table: "orders",
        filter: `customer_id=eq.${customerId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onUpdate?.(
              payload.new as Row,
              (payload.old as Row | undefined) ?? undefined
            );
          }
        },
      },
    ];

    return getPoolManager().subscribe(`customer-orders-${customerId}`, bindings, {
      onReady: () => handlersRef.current.onReady?.(),
    });
  }, [customerId]);
}

/** Driver assigned deliveries. */
export function useDriverDeliveriesRealtime(
  driverId: string | null | undefined,
  handlers: {
    onInsert?: (row: Row) => void;
    onUpdate?: ChangeHandler;
    onDelete?: (oldRow: Row) => void;
    onReady?: RealtimeReadyCallback;
  }
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!driverId) return;

    const bindings: BindingConfig[] = [
      {
        event: "INSERT",
        table: "deliveries",
        filter: `driver_id=eq.${driverId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onInsert?.(payload.new as Row);
        },
      },
      {
        event: "UPDATE",
        table: "deliveries",
        filter: `driver_id=eq.${driverId}`,
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onUpdate?.(
              payload.new as Row,
              (payload.old as Row | undefined) ?? undefined
            );
          }
        },
      },
      {
        event: "DELETE",
        table: "deliveries",
        filter: `driver_id=eq.${driverId}`,
        handler: (payload) => {
          if (payload.old) {
            handlersRef.current.onDelete?.(payload.old as Row);
          }
        },
      },
    ];

    return getPoolManager().subscribe(`driver-deliveries-${driverId}`, bindings, {
      onReady: () => handlersRef.current.onReady?.(),
    });
  }, [driverId]);
}

/** Delivery row for merchant order detail card. */
export function useDeliveryForOrderRealtime(
  orderId: string | null | undefined,
  handlers: {
    onUpdate?: (row: Row) => void;
    onInsert?: (row: Row) => void;
    onReady?: RealtimeReadyCallback;
  }
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!orderId) return;

    const bindings: BindingConfig[] = [
      {
        event: "UPDATE",
        table: "deliveries",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onUpdate?.(payload.new as Row);
        },
      },
      {
        event: "INSERT",
        table: "deliveries",
        filter: `order_id=eq.${orderId}`,
        handler: (payload) => {
          if (payload.new) handlersRef.current.onInsert?.(payload.new as Row);
        },
      },
    ];

    return getPoolManager().subscribe(`delivery-order-${orderId}`, bindings, {
      onReady: () => handlersRef.current.onReady?.(),
    });
  }, [orderId]);
}

/** Admin platform order monitor — RLS scopes events to admin-readable rows. */
export function useAdminOrdersRealtime(handlers: {
  onInsert?: (row: Row) => void;
  onUpdate?: ChangeHandler;
  onReady?: RealtimeReadyCallback;
}) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const bindings: BindingConfig[] = [
      {
        event: "INSERT",
        table: "orders",
        handler: (payload) => {
          if (payload.new) handlersRef.current.onInsert?.(payload.new as Row);
        },
      },
      {
        event: "UPDATE",
        table: "orders",
        handler: (payload) => {
          if (payload.new) {
            handlersRef.current.onUpdate?.(
              payload.new as Row,
              (payload.old as Row | undefined) ?? undefined
            );
          }
        },
      },
    ];

    return getPoolManager().subscribe("admin-orders", bindings, {
      onReady: () => handlersRef.current.onReady?.(),
    });
  }, []);
}
