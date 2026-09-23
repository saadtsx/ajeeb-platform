"use client";

import { useRouter } from "next/navigation";
import { useOrderRealtime } from "@/lib/realtime/hooks";
import { OrderCollaborationPanel } from "@/components/orders/order-collaboration-panel";
import type { OrderProductCartMeta } from "@/lib/cart/order-sync";
import type {
  CollaborationCatalogProduct,
  OrderCollaborationItem,
  OrderMessage,
  PendingSubstitution,
  ResolvedQtyRevision,
} from "@/lib/orders/collaboration";

export function OrderCollaborationLive(props: {
  locale: string;
  orderId: string;
  role: "customer" | "merchant";
  status: string;
  customerActionRequired: boolean;
  belowMinOrder: boolean;
  minOrderSar: number;
  subtotalSar: number;
  items: OrderCollaborationItem[];
  messages: OrderMessage[];
  pendingSubstitutions: PendingSubstitution[];
  draftSubstitutions?: PendingSubstitution[];
  resolvedQtyRevisions?: ResolvedQtyRevision[];
  catalog: CollaborationCatalogProduct[];
  merchantId?: string | null;
  merchantName?: string;
  merchantDeliveryFeeSar?: number;
  freeDeliveryThresholdSar?: number;
  productCartMetaById?: Record<string, OrderProductCartMeta>;
}) {
  const router = useRouter();
  const refresh = () => router.refresh();
  useOrderRealtime(props.orderId, {
    onMessageInsert: refresh,
    onOrderUpdate: refresh,
    onChangeRequestInsert: refresh,
    onChangeRequestUpdate: refresh,
    onOrderItemInsert: refresh,
    onOrderItemUpdate: refresh,
    onOrderItemDelete: refresh,
  });

  return <OrderCollaborationPanel {...props} />;
}
