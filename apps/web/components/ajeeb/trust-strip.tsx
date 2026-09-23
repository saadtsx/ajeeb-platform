import { TrustBrandIcon } from "./brand-icon";
import type { TrustBrandIconName } from "@/lib/icon-assets";

const ITEMS: {
  id: string;
  icon: TrustBrandIconName;
  title_en: string;
  title_ar: string;
  subtitle_en: string;
  subtitle_ar: string;
}[] = [
  {
    id: "delivery",
    icon: "fastDelivery",
    title_en: "Fast delivery",
    title_ar: "توصيل سريع",
    subtitle_en: "From baqalas in your area",
    subtitle_ar: "من بقالات حيّك",
  },
  {
    id: "local",
    icon: "localBaqala",
    title_en: "Local baqalas",
    title_ar: "بقالات محلية",
    subtitle_en: "Support neighborhood shops",
    subtitle_ar: "ادعم متاجر حيّك",
  },
  {
    id: "payment",
    icon: "payOnDelivery",
    title_en: "Pay on delivery",
    title_ar: "ادفع عند الاستلام",
    subtitle_en: "Cash or card at your door",
    subtitle_ar: "نقداً أو شبكة عند بابك",
  },
];

export function TrustStrip({ locale }: { locale: string }) {
  const ar = locale === "ar";

  return (
    <section className="w-full" aria-label={ar ? "لماذا عجيب" : "Why Ajeeb"}>
      <div className="grid grid-cols-3 gap-2 md:hidden">
        {ITEMS.map((item) => {
          const title = ar ? item.title_ar : item.title_en;
          return (
            <div
              key={item.id}
              className="flex flex-col items-center gap-2 rounded-[18px] bg-white p-2.5 text-center"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center text-ajeeb">
                <TrustBrandIcon name={item.icon} className="h-9 w-9" />
              </span>
              <p className="text-[11px] font-bold leading-tight text-[#1e1a28]">
                {title}
              </p>
            </div>
          );
        })}
      </div>

      <div className="hidden rounded-[22px] border border-[#ead9fb] bg-[#f7eefe] p-4 md:grid md:grid-cols-3 md:gap-[14px]">
        {ITEMS.map((item) => {
          const title = ar ? item.title_ar : item.title_en;
          const subtitle = ar ? item.subtitle_ar : item.subtitle_en;
          return (
            <div key={item.id} className="flex min-w-0 items-center gap-3">
              <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center text-ajeeb">
                <TrustBrandIcon name={item.icon} className="h-10 w-10" />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold leading-tight text-[#1e1a28]">
                  {title}
                </p>
                <p className="mt-0.5 truncate text-xs font-medium text-[#6b6480]">
                  {subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
