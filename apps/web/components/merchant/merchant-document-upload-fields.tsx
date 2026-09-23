"use client";

import {
  MERCHANT_OWNER_ID_TYPES,
  merchantOwnerIdOptionLabel,
} from "@/lib/merchants/document-types";

const inputCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-bold text-ink";
const fileInputCls = `${inputCls} file:me-3 file:rounded-lg file:border-0 file:bg-brand-light file:px-3 file:py-1 file:text-xs file:font-bold file:text-brand`;

const ACCEPT =
  ".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf";
const IMAGE_ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";

export function MerchantDocumentUploadFields({ locale }: { locale: string }) {
  const ar = locale === "ar";

  return (
    <section className="space-y-3 rounded-[20px] border border-line bg-surface p-4">
      <h2 className="text-sm font-bold text-ink">
        {ar ? "مستندات التحقق" : "Verification documents"}
      </h2>
      <p className="text-xs text-ink-muted">
        {ar
          ? "ارفع JPEG أو PNG أو PDF. لا يوجد حد أقصى لحجم الملف."
          : "Upload JPEG, PNG, or PDF. No file size limit."}
      </p>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <label className="block">
          <span className={labelCls}>
            {ar ? "1. هوية المالك" : "1. Owner ID"}
          </span>
          <select
            name="ownerIdType"
            required
            className={`${inputCls} mb-3`}
            defaultValue="civil_id"
          >
            {MERCHANT_OWNER_ID_TYPES.map((type) => (
              <option key={type} value={type}>
                {merchantOwnerIdOptionLabel(type, locale)}
              </option>
            ))}
          </select>
          <input
            name="ownerIdDocument"
            type="file"
            required
            accept={ACCEPT}
            className={fileInputCls}
          />
        </label>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <label className="block">
          <span className={labelCls}>
            {ar
              ? "2. إثبات العنوان (العنوان الوطني — سبل Saudi Post)"
              : "2. Proof of address — SPL National Address / العنوان الوطني (Saudi Post | سبل)"}
          </span>
          <input
            name="addressProofDocument"
            type="file"
            required
            accept={ACCEPT}
            className={fileInputCls}
          />
        </label>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <input type="hidden" name="shopRegistrationType" value="commercial_registration" />
        <label className="block">
          <span className={labelCls}>
            {ar
              ? "3. شهادة السجل التجاري"
              : "3. Shop Commercial Registration / شهادة السجل التجاري"}
          </span>
          <input
            name="commercialRegistrationDocument"
            type="file"
            required
            accept={ACCEPT}
            className={fileInputCls}
          />
        </label>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <label className="block">
          <span className={labelCls}>
            {ar
              ? "4. رخصة بلدية"
              : "4. Shop Municipal (Balady) License / رخصة بلدية"}
          </span>
          <input
            name="municipalLicenseDocument"
            type="file"
            required
            accept={ACCEPT}
            className={fileInputCls}
          />
        </label>
      </div>
    </section>
  );
}

export function MerchantStorePhotoUploadFields({ locale }: { locale: string }) {
  const ar = locale === "ar";

  return (
    <section className="space-y-3 rounded-[20px] border border-line bg-surface p-4">
      <h2 className="text-sm font-bold text-ink">
        {ar ? "صور المتجر" : "Store photos"}
      </h2>
      <p className="text-xs text-ink-muted">
        {ar
          ? "ارفع JPEG أو PNG. يُفضّل صورة واضحة وعالية الجودة."
          : "Upload JPEG or PNG. Prefer a clear, high-quality image."}
      </p>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <label className="block">
          <span className={labelCls}>
            {ar
              ? "صورة خارجية للمتجر"
              : "Shop outside photo / صورة خارجية للمتجر"}
          </span>
          <p className="mb-2 text-xs text-ink-muted">
            {ar
              ? "ارفع صورة واضحة لواجهة المتجر من الخارج. يُفضّل أن يظهر اسم المتجر/اللوحة بوضوح."
              : "Upload a clear photo of the shop/storefront from outside. The shop name or signboard should be visible if possible."}
          </p>
          <input
            name="shopOutsidePhoto"
            type="file"
            required
            accept={IMAGE_ACCEPT}
            className={fileInputCls}
          />
        </label>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <label className="block">
          <span className={labelCls}>
            {ar
              ? "شعار العلامة / صورة الملف التجاري"
              : "Brand logo / profile picture / شعار العلامة / صورة الملف التجاري"}
          </span>
          <p className="mb-2 text-xs text-ink-muted">
            {ar
              ? "ارفع شعار العلامة أو صورة الملف التجاري. يُفضّل صورة واضحة وعالية الجودة."
              : "Upload the merchant brand logo or business profile picture. Preferably a clear, high-quality image."}
          </p>
          <input
            name="brandLogo"
            type="file"
            required
            accept={IMAGE_ACCEPT}
            className={fileInputCls}
          />
        </label>
      </div>
    </section>
  );
}
