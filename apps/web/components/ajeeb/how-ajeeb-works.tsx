import Image from "next/image";
import { HOME_ASSETS } from "@/lib/home-assets";
import { HomeSectionHeading } from "./home-section-heading";
import { homeCard } from "@/lib/home-layout";

const STEPS = [
  {
    image: HOME_ASSETS.howStepLocation,
    imageAlt: { ar: "حدد موقع التوصيل", en: "Set delivery location" },
    ar: { title: "حدد موقعك", desc: "نعرض البقالات التي توصل لمنطقتك." },
    en: { title: "Set your location", desc: "We show super markets that deliver to you." },
  },
  {
    image: HOME_ASSETS.howStepStore,
    imageAlt: { ar: "اختر متجرك", en: "Pick a store" },
    ar: { title: "اختر متجرك", desc: "تصفح منتجات حقيقية بأسعار المتجر." },
    en: { title: "Pick a store", desc: "Browse real products at store prices." },
  },
  {
    image: HOME_ASSETS.howStepPayment,
    imageAlt: { ar: "ادفع عند الاستلام", en: "Pay on delivery" },
    ar: { title: "ادفع عند الاستلام", desc: "نقداً أو شبكة عند باب بيتك." },
    en: { title: "Pay cash/POS", desc: "Cash or card at your door." },
  },
  {
    image: HOME_ASSETS.howStepDelivery,
    imageAlt: { ar: "السائق يوصلك", en: "Driver delivers" },
    ar: { title: "السائق يوصلك", desc: "تتبع طلبك حتى باب البيت." },
    en: { title: "Driver delivers", desc: "Track your order to your door." },
  },
];

export function HowAjeebWorks({ locale }: { locale: string }) {
  const ar = locale === "ar";

  return (
    <section className="w-full" aria-label={ar ? "كيف يعمل عجيب" : "How Ajeeb works"}>
      <HomeSectionHeading title={ar ? "كيف يعمل عجيب" : "How Ajeeb works"} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => {
          const text = ar ? step.ar : step.en;
          const alt = ar ? step.imageAlt.ar : step.imageAlt.en;
          return (
            <article
              key={i}
              className={`flex items-center gap-3 p-3 ${homeCard}`}
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-ajeeb-lavender ring-1 ring-ajeeb-border/40">
                <Image
                  src={step.image}
                  alt={alt}
                  fill
                  loading="lazy"
                  sizes="64px"
                  className="object-cover"
                />
                <span
                  className="absolute -end-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ajeeb text-[10px] font-extrabold text-white shadow"
                >
                  {i + 1}
                </span>
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-ajeeb-text">{text.title}</h3>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-ajeeb-muted">
                  {text.desc}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
