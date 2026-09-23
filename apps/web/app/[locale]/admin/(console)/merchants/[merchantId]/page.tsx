import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminMerchantReviewActions } from "@/components/admin/admin-merchant-review-actions";
import { MerchantStatusBadge } from "@/components/dashboard/status-badge";
import { PageHeader } from "@/components/shared/page-header";
import {
  ownerIdTypeLabel,
  merchantDocumentLabel,
} from "@/lib/merchants/document-types";
import { getAdminMerchantReview } from "@/server/queries/admin-dashboard";

function Detail({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs font-bold text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}

function DocumentCard({
  title,
  typeLabel,
  viewUrl,
  downloadUrl,
  ar,
}: {
  title: string;
  typeLabel: string | null;
  viewUrl: string | null;
  downloadUrl: string | null;
  ar: boolean;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-page p-4">
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        {typeLabel && (
          <p className="text-xs text-ink-muted">{typeLabel}</p>
        )}
      </div>
      {viewUrl || downloadUrl ? (
        <div className="flex flex-wrap gap-2">
          {viewUrl && (
            <a
              href={viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white"
            >
              {ar ? "عرض" : "View"}
            </a>
          )}
          {downloadUrl && (
            <a
              href={downloadUrl}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-brand"
            >
              {ar ? "تنزيل" : "Download"}
            </a>
          )}
        </div>
      ) : (
        <p className="text-xs text-ink-muted">
          {ar ? "لم يُرفع هذا المستند." : "This document was not uploaded."}
        </p>
      )}
    </div>
  );
}

export default async function AdminMerchantReviewPage({
  params,
}: {
  params: Promise<{ locale: string; merchantId: string }>;
}) {
  const { locale, merchantId } = await params;
  const ar = locale === "ar";
  const merchant = await getAdminMerchantReview(merchantId);
  if (!merchant) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={ar ? "مراجعة المتجر" : "Review store"}
        description={merchant.businessName}
      />
      <p>
        <Link
          href={`/${locale}/admin/merchants`}
          className="text-sm font-bold text-ajeeb hover:underline"
        >
          {ar ? "← العودة للتجار" : "← Back to merchants"}
        </Link>
      </p>

      <section className="space-y-3 rounded-[20px] border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">{merchant.businessName}</h2>
            {merchant.businessNameAr && (
              <p className="text-sm text-ink-muted">{merchant.businessNameAr}</p>
            )}
          </div>
          <MerchantStatusBadge status={merchant.status} label={merchant.status} />
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Detail label={ar ? "المالك" : "Owner"} value={merchant.ownerName} />
          <Detail
            label={ar ? "البريد" : "Email"}
            value={merchant.ownerEmail ?? merchant.email}
          />
          <Detail label={ar ? "الجوال" : "Phone"} value={merchant.phone} />
          <Detail label={ar ? "المدينة" : "City"} value={merchant.city} />
          <Detail
            label={ar ? "العنوان" : "Address"}
            value={merchant.addressLine}
          />
          <Detail
            label={ar ? "رقم السجل التجاري" : "CR number"}
            value={merchant.commercialRegistrationNumber}
          />
        </dl>
        {merchant.adminNote && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span className="font-bold">
              {ar ? "آخر ملاحظة: " : "Last note: "}
            </span>
            {merchant.adminNote}
          </p>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <DocumentCard
          title={
            merchant.ownerIdType
              ? ownerIdTypeLabel(merchant.ownerIdType, locale)
              : ar
                ? "1. هوية المالك"
                : "1. Owner ID"
          }
          typeLabel={null}
          viewUrl={merchant.ownerIdViewUrl}
          downloadUrl={merchant.ownerIdDownloadUrl}
          ar={ar}
        />
        <DocumentCard
          title={merchantDocumentLabel("addressProof", locale)}
          typeLabel={null}
          viewUrl={merchant.addressProofViewUrl}
          downloadUrl={merchant.addressProofDownloadUrl}
          ar={ar}
        />
        <DocumentCard
          title={merchantDocumentLabel("commercialRegistration", locale)}
          typeLabel={null}
          viewUrl={merchant.commercialRegistrationViewUrl}
          downloadUrl={merchant.commercialRegistrationDownloadUrl}
          ar={ar}
        />
        <DocumentCard
          title={merchantDocumentLabel("municipalLicense", locale)}
          typeLabel={null}
          viewUrl={merchant.municipalLicenseViewUrl}
          downloadUrl={merchant.municipalLicenseDownloadUrl}
          ar={ar}
        />
        <DocumentCard
          title={merchantDocumentLabel("shopOutsidePhoto", locale)}
          typeLabel={null}
          viewUrl={merchant.shopOutsidePhotoViewUrl}
          downloadUrl={merchant.shopOutsidePhotoDownloadUrl}
          ar={ar}
        />
        <DocumentCard
          title={merchantDocumentLabel("brandLogo", locale)}
          typeLabel={null}
          viewUrl={merchant.brandLogoViewUrl}
          downloadUrl={merchant.brandLogoDownloadUrl}
          ar={ar}
        />
      </section>

      <AdminMerchantReviewActions
        locale={locale}
        merchantId={merchant.id}
        status={merchant.status}
      />
    </div>
  );
}
