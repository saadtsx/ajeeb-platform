"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCustomerOrdersRealtime } from "@/lib/realtime/hooks";
import {
  fetchCustomerOrderListRow,
  fetchCustomerOrdersListForReconcile,
} from "@/lib/realtime/client-queries";
import { isSameOrNewerTimestamp, mergeCustomerOrderListItems } from "@/lib/realtime/reconcile";
import {
  CustomerOrdersTabs,
  type CustomerOrderListItem,
} from "@/components/customer/customer-orders-tabs";
import { customerStoreDisplayName } from "@/lib/orders/display";

function mapRow(
  row: Record<string, unknown>,
  locale: string
): CustomerOrderListItem {
  const merchants = row.merchants as {
    business_name?: string;
    business_name_ar?: string;
  } | null;
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    status: row.status as string,
    totalSar: Number(row.total_sar),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    storeName: customerStoreDisplayName(merchants, locale),
    merchantId: (row.merchant_id as string | null | undefined) ?? null,
    customerActionRequired: Boolean(row.customer_action_required),
  };
}

function mapReconcileRows(
  rows: Array<Record<string, unknown>>,
  locale: string
): CustomerOrderListItem[] {
  return rows.map((row) => mapRow(row, locale));
}

/** Pooled customer-orders realtime — always mounted, including empty lists. */
export function CustomerOrdersListLive({
  locale,
  customerId,
  initialOrders,
  initialLoadError = false,
  highlightOrderIds = [],
}: {
  locale: string;
  customerId: string;
  initialOrders: CustomerOrderListItem[];
  initialLoadError?: boolean;
  highlightOrderIds?: string[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [listReady, setListReady] = useState(initialLoadError);
  const reconcileGenRef = useRef(0);
  const mountedRef = useRef(true);

  const reconcileList = useCallback(async () => {
    const generation = ++reconcileGenRef.current;
    const { rows, error } = await fetchCustomerOrdersListForReconcile();
    if (!mountedRef.current || generation !== reconcileGenRef.current) return;

    if (error) {
      setLoadError(true);
      setListReady(true);
      return;
    }

    const incoming = mapReconcileRows(rows, locale);
    setLoadError(false);
    setOrders((prev) => mergeCustomerOrderListItems(prev, incoming));
    setListReady(true);
  }, [locale]);

  useCustomerOrdersRealtime(customerId, {
    onReady: reconcileList,
    onInsert: async (row) => {
      const id = row.id as string;
      const full = await fetchCustomerOrderListRow(id);
      if (!full || !mountedRef.current) return;
      setLoadError(false);
      setOrders((prev) => mergeCustomerOrderListItems(prev, [
        mapRow(full as Record<string, unknown>, locale),
      ]));
    },
    onUpdate: (row) => {
      const id = row.id as string;
      const status = row.status as string;
      const updatedAt = row.updated_at as string;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id && isSameOrNewerTimestamp(updatedAt, o.updatedAt)
            ? {
                ...o,
                status,
                updatedAt,
                totalSar: Number(row.total_sar ?? o.totalSar),
                customerActionRequired: Boolean(row.customer_action_required),
              }
            : o
        )
      );
    },
  });

  useEffect(() => {
    mountedRef.current = true;
    void reconcileList();
    return () => {
      mountedRef.current = false;
      reconcileGenRef.current += 1;
    };
  }, [reconcileList]);

  return (
    <CustomerOrdersTabs
      locale={locale}
      orders={orders}
      loadError={loadError}
      reconciling={!listReady && !loadError}
      onRetry={() => {
        void reconcileList();
      }}
      highlightOrderIds={highlightOrderIds}
    />
  );
}
