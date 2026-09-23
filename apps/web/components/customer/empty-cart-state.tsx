import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EmptyCartIllustration } from "./empty-cart-illustration";

export function EmptyCartState({
  title,
  description,
  action,
  desktopCard = true,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Wrap in the bordered white card at md+ — off inside the cart drawer, which already has its own panel chrome. */
  desktopCard?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex flex-col items-center gap-[18px] px-[30px] pb-[60px] pt-11 text-center",
        desktopCard &&
          "md:gap-5 md:rounded-[26px] md:border md:border-ajeeb-border md:bg-white md:px-10 md:py-16",
        className
      )}
    >
      <EmptyCartIllustration className="animate-empty-cart-enter" />
      <div className="flex flex-col items-center gap-1.5 md:gap-3.5">
        <p className="text-[19px] font-bold leading-snug text-ajeeb-text opacity-0 animate-empty-cart-enter [animation-delay:80ms] [animation-fill-mode:forwards] md:text-[21px] md:leading-[1.4]">
          {title}
        </p>
        {description ? (
          <p className="max-w-[280px] text-sm font-medium leading-[1.6] text-ajeeb-muted opacity-0 animate-empty-cart-enter [animation-delay:140ms] [animation-fill-mode:forwards] md:max-w-[340px] md:text-[14.5px]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="opacity-0 animate-empty-cart-enter [animation-delay:200ms] [animation-fill-mode:forwards]">
          {action}
        </div>
      ) : null}
    </div>
  );
}
