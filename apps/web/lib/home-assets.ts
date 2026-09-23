/**
 * Homepage visual assets (served from /public, work on Vercel as-is).
 *
 * hero-section.png           -> default homepage hero visual (groceries + Riyadh skyline)
 * hero-ramadan-campaign.png  -> FE-M8A Ramadan campaign artwork for the homepage hero slot
 * first-c.png                -> free delivery promo banner visual
 * second-c.png               -> support local baqala promo banner visual
 * footer-design.png          -> original full-frame footer artwork (not served)
 * footer-design-band.webp    -> cropped 1536×192 band actually painted in the footer
 *
 * Weekday hero artwork rotates by Riyadh day + time-of-day via
 * `lib/home-hero-artwork.ts` → /images/home/hero-week/hero-{day}-{part}.png
 *
 * homepage-reference.png is a design reference ONLY and must never be
 * rendered in the UI.
 */
export const HOME_ASSETS = {
  hero: "/images/home/hero-section.png",
  heroRamadan: "/images/home/hero-ramadan-campaign.png",
  /** @deprecated Use resolveHeroArtworkForRiyadh() — kept as fallback */
  heroWeekFallback: "/images/home/hero-week/hero-sun-afternoon.png",
  promoFreeDelivery: "/images/home/first-c.png",
  promoLocalBaqala: "/images/home/second-c.png",
  footerDesign: "/images/home/footer-design-band.webp",
  howStepLocation: "/images/home/how-step-1-location.png",
  howStepStore: "/images/home/how-step-2-store.png",
  howStepPayment: "/images/home/how-step-3-payment.png",
  howStepDelivery: "/images/home/how-step-4-delivery.png",
  startupSpark: "/images/home/home-startup-spark.png",
  energyWave: "/images/home/home-energy-wave.png",
} as const;

/** @deprecated Trust strip uses SVG brand icons — see lib/icon-assets.ts TRUST_ICON_PATHS */
export const TRUST_STRIP_ASSETS = {
  fastDelivery: "/icons/trust/fast-delivery.svg",
  localBaqalas: "/icons/trust/local-baqala.svg",
  addToCart: "/images/home/trust/cart-h3.png",
  payOnDelivery: "/icons/trust/pay-on-delivery.svg",
} as const;
