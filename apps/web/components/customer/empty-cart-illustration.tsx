"use client";

import { LottiePlayer } from "@/components/shared/lottie-player";
import { cn } from "@/lib/utils";

/** Circular lavender badge holding the empty-cart illustration — 190/150px mobile, 230/180px desktop. */
export function EmptyCartIllustration({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex h-[190px] w-[190px] shrink-0 items-center justify-center rounded-full bg-ajeeb-lavender md:h-[230px] md:w-[230px]",
        className
      )}
      aria-hidden
    >
      <div className="relative h-[150px] w-[150px] md:h-[180px] md:w-[180px]">
        <LottiePlayer path="/lottie/empty-cart.json" className="h-full w-full" />
      </div>
    </div>
  );
}
