import Link from "next/link";

export function FigmaFooter({ locale }: { locale: string }) {
  return (
    <footer className="footer" id="contact">
      <div className="foot-grid">
        <div>
          <h3 className="brand-foot">AJEEB</h3>
          <p>
            {locale === "ar"
              ? "رؤيتنا تقديم الراحة ومساعدة متاجرك على زيادة مبيعاتك."
              : "Our vision is to provide convenience and help increase your sales business."}
          </p>
        </div>
        <div>
          <h4>{locale === "ar" ? "الصفحات" : "Pages"}</h4>
          <Link href={`/${locale}`}>{locale === "ar" ? "الرئيسية" : "Home"}</Link>
          <Link href={`/${locale}/stores`}>
            {locale === "ar" ? "المنتجات" : "Products"}
          </Link>
          <Link href={`/${locale}/cart`}>{locale === "ar" ? "السلة" : "Cart"}</Link>
        </div>
        <div>
          <h4>{locale === "ar" ? "المجتمع" : "Community"}</h4>
          <Link href={`/${locale}/orders`}>
            {locale === "ar" ? "طلباتي" : "My orders"}
          </Link>
          <Link href={`/${locale}/profile`}>
            {locale === "ar" ? "الحساب" : "Account"}
          </Link>
        </div>
        <div>
          <h4>{locale === "ar" ? "للشركاء" : "Partners"}</h4>
          <Link href={`/${locale}/auth/login`}>
            {locale === "ar" ? "تسجيل الدخول" : "Login"}
          </Link>
          <Link href={`/${locale}/merchant`}>
            {locale === "ar" ? "التاجر" : "Merchant"}
          </Link>
        </div>
      </div>
      <div className="mail">Ajeebexample@gmail.com</div>
    </footer>
  );
}
