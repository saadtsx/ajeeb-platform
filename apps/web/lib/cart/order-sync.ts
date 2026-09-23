import type { CartItem } from "./types";
import type {
  OrderCollaborationItem,
  ResolvedQtyRevision,
} from "@/lib/orders/collaboration";

export type OrderProductCartMeta = {
  nameAr: string;
  nameEn: string;
  unit: string;
  imageUrl?: string;
};

/** Build local cart lines from the live order after store qty updates. */
export function buildCartItemsFromOrder(
  items: OrderCollaborationItem[],
  resolvedQtyRevisions: ResolvedQtyRevision[],
  productCartMetaById: Record<string, OrderProductCartMeta>
): CartItem[] {
  const removedItemIds = new Set(
    resolvedQtyRevisions
      .filter((row) => row.customerResponse === "removed_item")
      .map((row) => row.originalItemId)
  );

  return items
    .filter((item) => item.quantity > 0 && !removedItemIds.has(item.id))
    .map((item) => {
      const meta = productCartMetaById[item.merchantProductId];
      const fallbackName = item.productName;
      return {
        productId: item.merchantProductId,
        nameAr: meta?.nameAr ?? fallbackName,
        nameEn: meta?.nameEn ?? fallbackName,
        unit: meta?.unit ?? "",
        unitPriceSar: item.unitPriceSar,
        quantity: item.quantity,
        imageUrl: meta?.imageUrl,
      };
    });
}
