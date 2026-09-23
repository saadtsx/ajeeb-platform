import { CartIcon } from "@/components/ajeeb/icons";

export function AuthCheckoutBanner({ locale }: { locale: string }) {
  const ar = locale === "ar";
  return (
    <div
      className="mt-4 flex items-start gap-2.5 rounded-2xl border border-ajeeb-border/70 bg-ajeeb-lavender px-3.5 py-2.5"
      role="status"
    >
      <CartIcon className="mt-0.5 h-4 w-4 shrink-0 text-ajeeb" aria-hidden />
      <p className="text-xs font-semibold leading-snug text-ajeeb-text">
        {ar
          ? "سلتك محفوظة على هذا الجهاز. سنعيدك إلى إتمام الطلب بعد تسجيل الدخول."
          : "Your basket stays on this device. We will return you to checkout after sign in."}
      </p>
    </div>
  );
}
