import { getTranslations } from "next-intl/server";
import { TrustFastDeliveryIcon } from "./brand-icon";

/**
 * Mobile ETA card — average delivery from open nearby baqalas.
 */
export async function DeliveryEtaCard({
  locale,
  avgMinutes,
  anyOpen,
}: {
  locale: string;
  avgMinutes: number | null;
  anyOpen: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "home" });

  return (
    <div className="flex items-center gap-[13px] rounded-[22px] border border-[#ead9fb] bg-white px-[14px] py-3">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center text-ajeeb">
        <TrustFastDeliveryIcon className="h-11 w-11" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16.5px] font-semibold leading-tight text-[#1e1a28]">
          {avgMinutes
            ? t("deliveryEtaTitle", { minutes: avgMinutes })
            : t("deliveryEtaFallback")}
        </p>
        {avgMinutes ? (
          <p className="mt-0.5 truncate text-[12.5px] font-medium text-[#6b6480]">
            {t("deliveryEtaSubtitle")}
          </p>
        ) : null}
      </div>
      {avgMinutes ? (
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            anyOpen
              ? "bg-[#e7f6ee] text-[#1f9d63]"
              : "bg-gray-100 text-gray-500"
          }`}
        >
          {anyOpen ? t("open") : t("closed")}
        </span>
      ) : null}
    </div>
  );
}
