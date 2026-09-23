import type { ReactNode } from "react";
import Image from "next/image";
import { homeCard } from "@/lib/home-layout";
import { cn } from "@/lib/utils";

export function CustomerEmptyPanel({
  icon,
  imageSrc,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  imageSrc?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        `flex flex-col items-center px-6 py-12 text-center ${homeCard}`,
        className
      )}
    >
      {imageSrc ? (
        <div className="relative mb-4 h-28 w-28 shrink-0 sm:h-32 sm:w-32">
          <Image
            src={imageSrc}
            alt=""
            fill
            sizes="(max-width: 640px) 112px, 128px"
            className="object-contain"
          />
        </div>
      ) : icon ? (
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-ajeeb-lavender text-ajeeb">
          {icon}
        </div>
      ) : null}
      <p className="text-base font-extrabold text-ajeeb-text">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-sm font-medium text-ajeeb-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
