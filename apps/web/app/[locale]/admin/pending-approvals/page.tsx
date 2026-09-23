import { getTranslations } from "next-intl/server";
import { AdminPendingMerchantActions } from "@/components/admin/admin-pending-merchant-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ownerIdTypeLabel } from "@/lib/merchants/document-types";
import { formatSar } from "@/lib/utils";
import { getAdminPendingMerchants } from "@/server/queries/admin-dashboard";

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="grid gap-0.5 sm:grid-cols-[140px_1fr]">
      <dt className="text-xs font-bold text-ink-muted">{label}</dt>
      <dd className="text-sm text-ink">{value}</dd>
    </div>
  );
}

export default async function AdminPendingApprovalsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const merchants = await getAdminPendingMerchants();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("pendingApprovals")}
        description={
          ar
            ? `${merchants.length} طلب بانتظار المراجعة`
            : `${merchants.length} application(s) awaiting review`
        }
      />

      {!merchants.length ? (
        <EmptyState
          title={ar ? "لا توجد طلبات معلقة" : "No pending applications"}
          description={
            ar
              ? "ستظهر طلبات التجار الجديدة هنا بعد إكمال التسجيل."
              : "New merchant applications will appear here after registration."
          }
        />
      ) : (
        <div className="space-y-4">
          {merchants.map((m) => (
            <article
              key={m.id}
              className="space-y-4 rounded-[20px] border border-line bg-surface p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-ink">{m.businessName}</h2>
                  {m.businessNameAr && (
                    <p className="text-sm text-ink-muted">{m.businessNameAr}</p>
                  )}
                  <p className="mt-1 text-xs text-ink-muted">
                    {ar ? "تاريخ التقديم:" : "Submitted:"}{" "}
                    {new Date(m.createdAt).toLocaleString(
                      ar ? "ar-SA" : "en-SA"
                    )}
                  </p>
                </div>
                <AdminPendingMerchantActions locale={locale} merchantId={m.id} />
              </div>

              <dl className="grid gap-2 sm:grid-cols-2">
                <DetailRow
                  label={ar ? "المالك" : "Owner"}
                  value={m.ownerName ?? undefined}
                />
                <DetailRow
                  label={ar ? "البريد" : "Email"}
                  value={m.ownerEmail ?? m.email ?? undefined}
                />
                <DetailRow
                  label={ar ? "الجوال" : "Phone"}
                  value={m.phone ?? m.ownerPhone ?? undefined}
                />
                <DetailRow label={ar ? "المدينة" : "City"} value={m.city} />
                <DetailRow
                  label={ar ? "العنوان" : "Address"}
                  value={m.addressLine ?? undefined}
                />
                <DetailRow
                  label={ar ? "الفئة" : "Category"}
                  value={m.categoryName ?? undefined}
                />
                <DetailRow
                  label={ar ? "رقم السجل التجاري" : "CR number"}
                  value={m.commercialRegistrationNumber ?? undefined}
                />
                <DetailRow
                  label={ar ? "نطاق التوصيل" : "Delivery radius"}
                  value={`${m.serviceRadiusKm} ${ar ? "كم" : "km"}`}
                />
                <DetailRow
                  label={ar ? "رسوم التوصيل" : "Delivery fee"}
                  value={formatSar(m.deliveryFeeSar, ar ? "ar-SA" : "en-SA")}
                />
                <DetailRow
                  label={ar ? "الحد الأدنى للطلب" : "Min order"}
                  value={formatSar(m.minOrderSar, ar ? "ar-SA" : "en-SA")}
                />
                <DetailRow
                  label={ar ? "نوع هوية المالك" : "Owner ID type"}
                  value={
                    m.ownerIdType
                      ? ownerIdTypeLabel(m.ownerIdType, locale)
                      : undefined
                  }
                />
              </dl>

              <div className="flex flex-wrap gap-3 border-t border-line pt-3">
                {m.ownerIdDownloadUrl ? (
                  <a
                    href={m.ownerIdDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line bg-surface-page px-4 py-2 text-sm font-bold text-brand"
                  >
                    {ar ? "1. هوية المالك" : "1. Owner ID"}
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">
                    {ar ? "لم تُرفع هوية المالك" : "Owner ID not uploaded"}
                  </span>
                )}
                {m.addressProofDownloadUrl ? (
                  <a
                    href={m.addressProofDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line bg-surface-page px-4 py-2 text-sm font-bold text-brand"
                  >
                    {ar ? "2. إثبات العنوان" : "2. Proof of address"}
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">
                    {ar ? "لم يُرفع إثبات العنوان" : "Address proof not uploaded"}
                  </span>
                )}
                {m.commercialRegistrationDownloadUrl ? (
                  <a
                    href={m.commercialRegistrationDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line bg-surface-page px-4 py-2 text-sm font-bold text-brand"
                  >
                    {ar ? "3. السجل التجاري" : "3. Commercial Registration"}
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">
                    {ar
                      ? "لم تُرفع شهادة السجل التجاري"
                      : "Commercial Registration not uploaded"}
                  </span>
                )}
                {m.municipalLicenseDownloadUrl ? (
                  <a
                    href={m.municipalLicenseDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line bg-surface-page px-4 py-2 text-sm font-bold text-brand"
                  >
                    {ar ? "4. رخصة بلدية" : "4. Municipal (Balady) License"}
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">
                    {ar ? "لم تُرفع الرخصة البلدية" : "Municipal license not uploaded"}
                  </span>
                )}
                {m.shopOutsidePhotoDownloadUrl ? (
                  <a
                    href={m.shopOutsidePhotoDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line bg-surface-page px-4 py-2 text-sm font-bold text-brand"
                  >
                    {ar ? "صورة خارجية للمتجر" : "Shop outside photo"}
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">
                    {ar ? "لم تُرفع صورة المتجر" : "Shop outside photo not uploaded"}
                  </span>
                )}
                {m.brandLogoDownloadUrl ? (
                  <a
                    href={m.brandLogoDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-line bg-surface-page px-4 py-2 text-sm font-bold text-brand"
                  >
                    {ar ? "شعار العلامة" : "Brand logo"}
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">
                    {ar ? "لم يُرفع الشعار" : "Brand logo not uploaded"}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
