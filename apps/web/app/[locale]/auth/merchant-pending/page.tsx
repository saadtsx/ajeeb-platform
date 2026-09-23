import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { authLinkCls, authPrimaryBtnCls } from "@/components/auth/auth-field-styles";
import { ClockIcon, CloseIcon } from "@/components/ajeeb/icons";

export default async function MerchantPendingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  const { status } = await searchParams;
  const ar = locale === "ar";
  const rejected = status === "rejected";

  return (
    <AuthCard>
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-ajeeb-lavender text-ajeeb">
          {rejected ? (
            <CloseIcon className="h-6 w-6 text-red-600" />
          ) : (
            <ClockIcon className="h-6 w-6" />
          )}
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-ajeeb-text">
          {rejected
            ? ar
              ? "تم رفض الطلب"
              : "Application rejected"
            : ar
              ? "بانتظار الموافقة"
              : "Pending for approval"}
        </h1>
        <p className="text-sm font-medium leading-relaxed text-ajeeb-muted">
          {rejected
            ? ar
              ? "تم رفض طلب تسجيل متجرك. تواصل مع الإدارة إذا كنت تعتقد أن هذا خطأ."
              : "Your merchant application was rejected. Contact support if you believe this is a mistake."
            : ar
              ? "استلمنا طلبك ومستنداتك. سيراجعه فريق الإدارة ويمكنك تسجيل الدخول بعد الموافقة."
              : "We received your application and documents. Our team will review them. You can sign in once approved."}
        </p>
        <Link href={`/${locale}/auth/login`} className={authPrimaryBtnCls}>
          {ar ? "العودة لتسجيل الدخول" : "Back to sign in"}
        </Link>
        <Link href={`/${locale}`} className={`${authLinkCls} block text-sm`}>
          {ar ? "العودة للتسوق" : "Back to shopping"}
        </Link>
      </div>
    </AuthCard>
  );
}
