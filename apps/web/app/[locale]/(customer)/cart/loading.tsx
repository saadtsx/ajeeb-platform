import { CartSkeleton } from "@/components/customer/cart-skeleton";

export default function CartLoading() {
  return (
    <div
      className="mx-auto w-full max-w-3xl"
      aria-busy="true"
      aria-label="Loading cart"
    >
      <div className="mb-4 h-8 w-40 max-w-[70%] skeleton-shimmer rounded-lg" />
      <CartSkeleton variant="page" />
    </div>
  );
}
