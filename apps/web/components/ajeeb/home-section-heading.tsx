import Link from "next/link";
import { homeSectionSub, homeSectionTitle } from "@/lib/home-layout";
import { ChevronIcon } from "./icons";

export function HomeSectionHeading({
  title,
  subtitle,
  href,
  linkLabel,
  compactMobile = false,
  hideSubtitleOnMobile = false,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  linkLabel?: string;
  compactMobile?: boolean;
  hideSubtitleOnMobile?: boolean;
}) {
  return (
    <div
      className={`flex items-end justify-between gap-3 ${
        compactMobile ? "mb-2 md:mb-4" : "mb-4"
      }`}
    >
      <div className="min-w-0">
        <h2 className={homeSectionTitle}>{title}</h2>
        {subtitle && (
          <p
            className={`${homeSectionSub} ${
              hideSubtitleOnMobile ? "hidden md:block" : ""
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="flex shrink-0 items-center gap-1 text-sm font-bold text-ajeeb transition-colors hover:text-ajeeb-deep"
        >
          {linkLabel}
          <ChevronIcon className="h-3.5 w-3.5 rtl:rotate-180" />
        </Link>
      )}
    </div>
  );
}
