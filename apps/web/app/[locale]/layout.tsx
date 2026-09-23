import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { locales, type Locale } from "@/lib/i18n/config";
import { poppins, notoArabic, playfair } from "@/lib/fonts";
import "../globals.css";
import "@/styles/figma-legacy.css";
import "@/styles/figma-home.css";
import "@/styles/figma-overrides.css";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!locales.includes(locale as Locale)) {
    notFound();
  }

  const messages = await getMessages();
  const dir = locale === "ar" ? "rtl" : "ltr";
  const fontClass =
    locale === "ar"
      ? "font-arabic antialiased"
      : "font-sans antialiased";

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${poppins.variable} ${notoArabic.variable} ${playfair.variable}`}
      suppressHydrationWarning
    >
      <body className={`ajeeb-app ${fontClass}`}>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
