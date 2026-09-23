import { StoreCard } from "./store-card";
import { HomeSectionHeading } from "./home-section-heading";
import { withLocationSelector } from "@/lib/location/active-delivery";
import type { NearbyMerchant } from "@/server/queries/merchants";

const MAX_PICKS = 8;

/** Homepage's second baqala rail — same real nearby-merchant data as
 * "Nearby baqalas", just re-sorted by real rating instead of distance, so it
 * surfaces a different, genuinely-earned ordering rather than a duplicate
 * list. No separate query, no fabricated "recommended" score. */
export function TopPicksBaqalas({
  locale,
  stores,
  addressId,
}: {
  locale: string;
  stores: NearbyMerchant[];
  addressId?: string | null;
}) {
  const ar = locale === "ar";
  const rated = stores.filter((s) => Number(s.rating) > 0);
  const picks = [...rated]
    .sort((a, b) => Number(b.rating) - Number(a.rating))
    .slice(0, MAX_PICKS);

  if (picks.length === 0) return null;

  return (
    <section className="w-full" aria-label={ar ? "الأعلى تقييماً" : "Top picks"}>
      <HomeSectionHeading
        title={ar ? "الأعلى تقييماً بالقرب منك" : "Top picks near you"}
        subtitle={
          ar
            ? "أفضل البقالات تقييماً من عملاء عجيب"
            : "Highest-rated baqalas, rated by real Ajeeb customers"
        }
        href={withLocationSelector(`/${locale}/stores`, addressId)}
        linkLabel={ar ? "عرض الكل" : "See all"}
        compactMobile
        hideSubtitleOnMobile
      />

      <div
        className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto ps-3 pe-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
        role="list"
      >
        {picks.map((store) => (
          <div key={store.id} role="listitem" className="w-[280px] shrink-0 snap-start">
            <StoreCard locale={locale} store={store} addressId={addressId} />
          </div>
        ))}
      </div>

      <div className="hidden gap-4 md:grid md:grid-cols-3 lg:grid-cols-4">
        {picks.map((store) => (
          <StoreCard key={store.id} locale={locale} store={store} addressId={addressId} />
        ))}
      </div>
    </section>
  );
}
