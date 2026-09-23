import Image from "next/image";
import Link from "next/link";
import { HOME_ASSETS } from "@/lib/home-assets";

function PromoImageLink({
  href,
  image,
  alt,
  title,
  subtitle,
  cta,
}: {
  href: string;
  image: string;
  alt: string;
  title: string;
  subtitle: string;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="group relative block h-[168px] overflow-hidden rounded-3xl border border-[#ead9fb] bg-[#f2e8ff] transition hover:border-ajeeb/30 hover:shadow-md md:h-[220px]"
    >
      <Image
        src={image}
        alt={alt}
        fill
        loading="lazy"
        sizes="(max-width: 768px) 100vw, 50vw"
        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(30,10,60,.72) 0%, rgba(30,10,60,.4) 42%, transparent 68%)",
        }}
        aria-hidden
      />
      <div className="absolute inset-y-0 start-0 flex max-w-[62%] flex-col justify-center gap-1.5 p-5 md:max-w-[55%] md:gap-2 md:p-7">
        <p className="text-lg font-bold leading-tight text-white md:text-2xl">{title}</p>
        <p className="text-xs font-medium leading-snug text-white/85 md:text-sm">{subtitle}</p>
        <span className="mt-1.5 inline-flex w-fit items-center rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#5607a8] md:mt-2 md:px-4 md:py-2 md:text-sm">
          {cta}
        </span>
      </div>
    </Link>
  );
}

export function PromoBanners({ locale }: { locale: string }) {
  const ar = locale === "ar";

  return (
    <section aria-label={ar ? "عروض عجيب" : "Ajeeb highlights"}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-[18px]">
        <PromoImageLink
          href={`/${locale}/stores`}
          image={HOME_ASSETS.promoFreeDelivery}
          alt={ar ? "توصيل سريع إلى بابك" : "Fast delivery to your door"}
          title={ar ? "توصيل سريع إلى بابك" : "Fast delivery to your door"}
          subtitle={
            ar
              ? "بقالتك القريبة توصلك خلال دقائق"
              : "Your nearest baqala, delivered in minutes"
          }
          cta={ar ? "تصفح البقالات" : "Browse baqalas"}
        />
        <PromoImageLink
          href={`/${locale}/stores?shopType=supermarkets`}
          image={HOME_ASSETS.promoLocalBaqala}
          alt={ar ? "ادعم بقالة حيك" : "Support your local baqala"}
          title={ar ? "ادعم بقالة حيك" : "Support your local baqala"}
          subtitle={
            ar
              ? "كل طلب يدعم متجراً في منطقتك"
              : "Every order supports a shop in your neighborhood"
          }
          cta={ar ? "تسوق الآن" : "Shop now"}
        />
      </div>
    </section>
  );
}
