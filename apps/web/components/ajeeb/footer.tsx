import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { HOME_ASSETS } from "@/lib/home-assets";
import { ArrowIcon } from "./icons";
import { homeShell } from "@/lib/home-layout";
import { cn } from "@/lib/utils";

type FooterItem =
  | { label: string; href: string }
  | { label: string; comingSoon: true };

function FooterItemRow({
  item,
  comingSoonLabel,
}: {
  item: FooterItem;
  comingSoonLabel: string;
}) {
  if ("href" in item) {
    return (
      <Link
        href={item.href}
        className={cn(
          "rounded-sm text-sm font-medium text-ajeeb-muted transition-colors duration-150",
          "motion-reduce:transition-none",
          "focus-visible:outline-none focus-visible:text-ajeeb focus-visible:ring-2 focus-visible:ring-ajeeb/35",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb"
        )}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <span className="text-sm font-medium text-ajeeb-muted/70">
      {item.label}
      <span className="sr-only">{` — ${comingSoonLabel}`}</span>
    </span>
  );
}

export function AjeebFooter({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const comingSoon = ar ? "قريباً" : "Coming soon";

  const columns: { title: string; items: FooterItem[] }[] = [
    {
      title: ar ? "الدعم" : "Support",
      items: [
        { label: ar ? "مركز المساعدة" : "Help center", comingSoon: true },
        { label: ar ? "تواصل معنا" : "Contact us", comingSoon: true },
        { label: ar ? "الأسئلة الشائعة" : "FAQs", comingSoon: true },
      ],
    },
    {
      title: ar ? "الشركة" : "Company",
      items: [
        { label: ar ? "من نحن" : "About us", comingSoon: true },
        { label: ar ? "الوظائف" : "Careers", comingSoon: true },
        {
          label: ar ? "الشركاء" : "Partners",
          href: `/${locale}/become-merchant`,
        },
      ],
    },
    {
      title: ar ? "قانوني" : "Legal",
      items: [
        { label: ar ? "شروط الخدمة" : "Terms of service", comingSoon: true },
        { label: ar ? "سياسة الخصوصية" : "Privacy policy", comingSoon: true },
      ],
    },
  ];

  return (
    <footer className="mt-8 w-full border-t border-ajeeb-border/60 bg-ajeeb-lavender/40">
      <h2 className="sr-only">{ar ? "تذييل عجيب" : "Ajeeb footer"}</h2>
      <div className="relative h-24 w-full overflow-hidden">
        <Image
          src={HOME_ASSETS.footerDesign}
          alt=""
          fill
          loading="lazy"
          quality={75}
          sizes="(min-width: 768px) 100vw, 1px"
          className="object-cover object-center"
          aria-hidden
        />
        <div className="absolute inset-0 bg-ajeeb-lavender/55" />
      </div>

      <div className={`${homeShell} px-4 py-8 sm:px-6 md:px-8`}>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Logo locale={locale} size="footer" />
            <p className="mt-2 max-w-[240px] text-sm font-medium leading-relaxed text-ajeeb-muted">
              {ar
                ? "بقالة حيّك، أونلاين في دقائق. ادفع نقداً أو شبكة عند الاستلام."
                : "Your neighborhood super market, online in minutes. Pay cash or POS on delivery."}
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="mb-2 text-sm font-extrabold text-ajeeb-text">
                {col.title}
              </h3>
              <ul className="space-y-1.5">
                {col.items.map((item) => (
                  <li key={item.label}>
                    <FooterItemRow item={item} comingSoonLabel={comingSoon} />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <h3 className="mb-1 text-sm font-extrabold text-ajeeb-text">
              {ar ? "ابقَ على اطلاع" : "Stay in the loop"}
            </h3>
            <p className="mb-3 text-xs font-medium text-ajeeb-muted">
              {ar ? "آخر التحديثات والعروض المحلية." : "Get updates and local offers."}
            </p>
            <form
              className="flex overflow-hidden rounded-2xl border border-ajeeb-border/70 bg-white opacity-70"
              aria-label={ar ? "النشرة البريدية غير متاحة" : "Newsletter unavailable"}
            >
              <input
                type="email"
                disabled
                readOnly
                value=""
                placeholder={ar ? "غير متاح حالياً" : "Not available yet"}
                className="w-full min-w-0 border-0 bg-transparent px-3 py-2.5 text-sm font-medium text-ajeeb-muted outline-none placeholder:text-ajeeb-muted"
              />
              <button
                type="button"
                disabled
                aria-label={ar ? "النشرة غير متاحة" : "Newsletter unavailable"}
                className="flex shrink-0 cursor-not-allowed items-center justify-center bg-ajeeb/60 px-3 text-white"
              >
                <ArrowIcon className="h-4 w-4 rtl:rotate-180" />
              </button>
            </form>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-2 border-t border-ajeeb-border/60 pt-5 text-xs font-medium text-ajeeb-muted sm:flex-row sm:text-sm">
          <span>
            © {new Date().getFullYear()} Ajeeb.{" "}
            {ar ? "جميع الحقوق محفوظة." : "All rights reserved."}
          </span>
          <span>{ar ? "صُنع في الرياض" : "Made in Riyadh"}</span>
        </div>
      </div>
    </footer>
  );
}
