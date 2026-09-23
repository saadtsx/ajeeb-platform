import { CartView } from "@/components/customer/cart-view";
import { homeSectionTitle } from "@/lib/home-layout";

export default async function CartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className={`${homeSectionTitle} mb-4`}>
        {locale === "ar" ? "سلة التسوق" : "Your cart"}
      </h1>
      <CartView locale={locale} />
    </div>
  );
}
