import Link from "next/link";
import { Suspense } from "react";
import { MerchantStatusBadge } from "@/components/dashboard/status-badge";
import { DocumentsResubmittedNotice } from "@/components/merchant/documents-resubmitted-notice";
import { MerchantDocumentResubmitForm } from "@/components/merchant/merchant-document-resubmit-form";
import { Card, CardContent } from "@/components/ui/card";
import { getMerchantApplication } from "@/server/queries/merchants";

export async function MerchantApplicationPanel({
  locale,
  merchantId,
  fallbackName,
  fallbackStatus,
}: {
  locale: string;
  merchantId: string;
  fallbackName?: string;
  fallbackStatus?: string;
}) {
  const ar = locale === "ar";
  const merchant = await getMerchantApplication(merchantId);
  const name = merchant?.business_name ?? fallbackName ?? (ar ? "متجرك" : "Your store");
  const status = merchant?.status ?? fallbackStatus ?? "pending";
  const note = merchant?.admin_note ?? null;

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-lg font-bold">{name}</p>
            <MerchantStatusBadge status={status} label={status} />
          </div>
          <Suspense fallback={null}>
            <DocumentsResubmittedNotice locale={locale} />
          </Suspense>

          {status === "active" && (
            <>
              <p className="text-sm text-ink-muted">
                {ar
                  ? "متجرك مفعّل. يمكنك إدارة الطلبات والمنتجات من لوحة التحكم."
                  : "Your store is active. Manage orders and products from the dashboard."}
              </p>
              <Link
                href={`/${locale}/merchant`}
                className="inline-block text-sm font-bold text-ajeeb hover:underline"
              >
                {ar ? "لوحة التحكم" : "Dashboard"}
              </Link>
            </>
          )}

          {status === "pending" && (
            <p className="text-sm text-ink-muted">
              {ar
                ? "تم استلام مستنداتك. سيراجعها فريق الإدارة قبل تفعيل لوحة التحكم."
                : "We received your documents. Admin will review them before you can use the dashboard."}
            </p>
          )}

          {status === "rejected" && (
            <div className="space-y-4">
              <p className="text-sm text-ink-muted">
                {ar
                  ? "طلبك قيد المراجعة. راجع السبب أدناه ثم ارفع المستندات المطلوبة مرة أخرى."
                  : "Your application is pending. Review the reason below, then upload the required documents again."}
              </p>
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
                {note ??
                  (ar
                    ? "يرجى رفع مستندات محدّثة وإعادة الإرسال."
                    : "Please upload updated documents and submit again.")}
              </p>
              <MerchantDocumentResubmitForm locale={locale} />
            </div>
          )}

          {status === "suspended" && (
            <div className="space-y-2">
              <p className="text-sm text-ink-muted">
                {ar
                  ? "تم حظر متجرك من الإدارة. لا يمكنك استقبال الطلبات حتى يتم إلغاء الحظر."
                  : "Admin blocked this store. You cannot receive orders until it is unblocked."}
              </p>
              {note && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {note}
                </p>
              )}
            </div>
          )}

          {status !== "active" &&
            status !== "pending" &&
            status !== "rejected" &&
            status !== "suspended" && (
              <p className="text-sm text-ink-muted">
                {ar
                  ? "حساب المتجر غير مفعّل حالياً. تواصل مع الإدارة."
                  : "This store account is not active yet. Contact admin if you need help."}
              </p>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
