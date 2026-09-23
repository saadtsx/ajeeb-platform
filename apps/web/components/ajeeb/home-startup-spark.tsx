import Image from "next/image";
import Link from "next/link";
import { HOME_ASSETS } from "@/lib/home-assets";
import { ArrowIcon } from "./icons";

export function HomeStartupSpark({ locale }: { locale: string }) {
  const ar = locale === "ar";

  const badges = ar
    ? ["🇸🇦 حيّك أولاً", "🚀 ستارت أب سعودي", "⚡ توصيل من البقالة"]
    : ["🇸🇦 Your hood first", "🚀 Saudi startup", "⚡ Super market-powered"];

  return (
    <section
      className="relative w-full overflow-hidden rounded-[28px] sm:rounded-[32px]"
      aria-label={ar ? "عجيب — ستارت أب سعودي" : "Ajeeb — Saudi startup"}
    >
      <div className="relative aspect-[21/9] min-h-[200px] w-full sm:min-h-[240px] md:min-h-[280px]">
        <Image
          src={HOME_ASSETS.startupSpark}
          alt={ar ? "عجيب — طاقة ستارت أب سعودي" : "Ajeeb — Saudi startup energy"}
          fill
          loading="lazy"
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1A1030]/90 via-[#2D1154]/55 to-transparent" />

        <div
          className="absolute inset-0 flex items-center px-6 py-8 sm:px-10 md:px-12 lg:px-14"
          dir={ar ? "rtl" : "ltr"}
        >
          <div className="flex max-w-lg flex-col gap-3 sm:gap-4">
            <div className="flex flex-wrap gap-2">
              {badges.map((badge) => (
                <span
                  key={badge}
                  className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold text-white backdrop-blur-sm sm:text-xs"
                >
                  {badge}
                </span>
              ))}
            </div>

            <h2 className="text-2xl font-extrabold leading-tight text-white drop-shadow-md sm:text-3xl md:text-4xl">
              {ar
                ? "مو جستكو — بقالة حيّك، بطريقة عجيب"
                : "Not just groceries — your super market, the Ajeeb way"}
            </h2>

            <p className="text-sm font-medium text-white/85 sm:text-base">
              {ar
                ? "منصة سعودية تربطك مع البقالة اللي تعرفها. طلب سريع، أسعار المتجر، ودفع عند بابك."
                : "A Saudi-born platform connecting you to super markets you already trust. Fast orders, store prices, pay at your door."}
            </p>

            <Link
              href={`/${locale}/stores`}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-extrabold text-ajeeb-deep shadow-lg transition-transform hover:scale-[1.03] hover:bg-amber-200"
            >
              {ar ? "جرّب عجيب الآن" : "Try Ajeeb now"}
              <ArrowIcon className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
