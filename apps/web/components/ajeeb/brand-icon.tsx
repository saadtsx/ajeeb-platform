import { CategoryBrandIcon } from "./icons/brand/category-icons";
import { NavBrandIcon } from "./icons/brand/nav-icons";
import type {
  CategoryBrandIconName,
  NavBrandIconName,
} from "@/lib/icon-assets";
import {
  TrustBrandIcon,
  TrustFastDeliveryIcon,
  TrustLocalBaqalaIcon,
  TrustPayOnDeliveryIcon,
} from "./icons/brand/trust-icons";
import type { TrustBrandIconName } from "@/lib/icon-assets";
import {
  LocationPinBrandIcon,
  OffersPercentBrandIcon,
} from "./icons/brand/ui-icons";

export type BrandIconName =
  | `nav-${NavBrandIconName}-outline`
  | `nav-${NavBrandIconName}-filled`
  | `category-${CategoryBrandIconName}`
  | `trust-${TrustBrandIconName}`
  | "ui-location-pin"
  | "ui-offers-percent";

export function BrandIcon({
  name,
  className,
}: {
  name: BrandIconName;
  className?: string;
}) {
  if (name.startsWith("nav-")) {
    const filled = name.endsWith("-filled");
    const navName = name
      .slice(4)
      .replace(/-filled$/, "")
      .replace(/-outline$/, "") as NavBrandIconName;
    return (
      <NavBrandIcon
        name={navName}
        className={className}
        filled={filled}
      />
    );
  }

  if (name.startsWith("category-")) {
    const cat = name.replace("category-", "") as CategoryBrandIconName;
    return <CategoryBrandIcon name={cat} className={className} />;
  }

  if (name.startsWith("trust-")) {
    const trust = name.replace("trust-", "") as TrustBrandIconName;
    return <TrustBrandIcon name={trust} className={className} />;
  }

  if (name === "ui-location-pin") {
    return <LocationPinBrandIcon className={className} />;
  }

  return <OffersPercentBrandIcon className={className} />;
}

export {
  NavBrandIcon,
  CategoryBrandIcon,
  TrustBrandIcon,
  TrustFastDeliveryIcon,
  TrustLocalBaqalaIcon,
  TrustPayOnDeliveryIcon,
  LocationPinBrandIcon,
  OffersPercentBrandIcon,
};
