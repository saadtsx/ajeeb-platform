"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart/cart-provider";
import { LottiePlayer } from "@/components/shared/lottie-player";

export function CartToast() {
  const { toastMessage } = useCart();
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) {
      setVisible(false);
      return;
    }
    setMessage(toastMessage);
    setVisible(true);
    const hide = window.setTimeout(() => setVisible(false), 2000);
    return () => window.clearTimeout(hide);
  }, [toastMessage]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed left-1/2 top-20 z-[60] max-w-[min(92vw,24rem)] -translate-x-1/2 ${
        visible ? "animate-toast-in" : "animate-toast-out"
      }`}
    >
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-ajeeb-deep px-4 py-1.5 text-sm font-bold text-white shadow-lg">
        <LottiePlayer
          path="/lottie/add-to-cart-success.json"
          loop={false}
          className="h-7 w-7 shrink-0"
        />
        <span className="min-w-0 text-start leading-snug line-clamp-2">{message}</span>
      </span>
    </div>
  );
}
