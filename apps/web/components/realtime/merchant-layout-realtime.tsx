"use client";

import { useCallback, useState, type ReactNode } from "react";
import {
  MerchantOrdersRealtimeProvider,
  useMerchantOrdersLiveHandlers,
} from "@/lib/realtime/merchant-orders-context";
import { isNewMerchantOrderStatus } from "@/lib/realtime/types";
import { DashboardShell } from "@/components/shared/dashboard-shell";
import type { SidebarItem } from "@/components/shared/dashboard-sidebar";

function MerchantSidebarWithBadge({
  locale,
  initialNewOrders,
  items,
  title,
  children,
}: {
  locale: string;
  initialNewOrders: number;
  items: SidebarItem[];
  title: string;
  children: ReactNode;
}) {
  const [newOrders, setNewOrders] = useState(initialNewOrders);
  const [revision, setRevision] = useState(0);

  const bump = useCallback(() => setRevision((r) => r + 1), []);

  useMerchantOrdersLiveHandlers({
    onInsert: (row) => {
      if (isNewMerchantOrderStatus(row.status as string)) {
        setNewOrders((n) => n + 1);
        bump();
      }
    },
    onUpdate: (row, old) => {
      const prev = old?.status as string | undefined;
      const next = row.status as string;
      if (prev && isNewMerchantOrderStatus(prev) && !isNewMerchantOrderStatus(next)) {
        setNewOrders((n) => Math.max(0, n - 1));
        bump();
      }
    },
  });

  const itemsWithBadge = items.map((item) =>
    item.href === "/merchant/orders"
      ? { ...item, badge: newOrders, badgeRevision: revision }
      : item
  );

  return (
    <DashboardShell locale={locale} items={itemsWithBadge} title={title}>
      {children}
    </DashboardShell>
  );
}

export function MerchantLayoutRealtime({
  locale,
  merchantId,
  initialNewOrders,
  items,
  title,
  children,
}: {
  locale: string;
  merchantId: string;
  initialNewOrders: number;
  items: SidebarItem[];
  title: string;
  children: ReactNode;
}) {
  return (
    <MerchantOrdersRealtimeProvider merchantId={merchantId} locale={locale}>
      <MerchantSidebarWithBadge
        locale={locale}
        initialNewOrders={initialNewOrders}
        items={items}
        title={title}
      >
        {children}
      </MerchantSidebarWithBadge>
    </MerchantOrdersRealtimeProvider>
  );
}
