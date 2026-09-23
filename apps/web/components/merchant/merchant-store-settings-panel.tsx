"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { LocationMapSection } from "@/components/customer/location-map-section";
import { MerchantCategoryMultiSelect } from "@/components/merchant/merchant-category-multi-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  merchantDocumentLabel,
  merchantOwnerIdOptionLabel,
  shopRegistrationTypeLabel,
} from "@/lib/merchants/document-types";
import type { MerchantOwnerIdType } from "@/lib/merchants/document-types";
import { formatPhoneDisplay, formatSar } from "@/lib/utils";
import { categoryLabelsForIds } from "@/lib/merchants/category-labels";
import type { MerchantStoreSettings } from "@/server/queries/merchant-store-settings";
import type { ActiveCategory } from "@/server/queries/categories";
import { updateMerchantStoreSettingsAction } from "@/server/actions/merchant-settings";

const inputCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-bold text-ink";

const RADIUS_OPTIONS = [5, 10, 15, 20];

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-3 last:border-0">
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="max-w-[65%] text-end text-sm font-medium text-ink">
        {value}
      </span>
    </div>
  );
}

function DocLink({
  label,
  url,
  ar,
}: {
  label: string;
  url: string | null;
  ar: boolean;
}) {
  return (
    <InfoRow
      label={label}
      value={
        url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-brand hover:underline"
          >
            {ar ? "عرض الملف" : "View file"}
          </a>
        ) : (
          "—"
        )
      }
    />
  );
}

export function MerchantStoreSettingsPanel({
  locale,
  initial,
  categories,
  isOpenNow,
}: {
  locale: string;
  initial: MerchantStoreSettings;
  categories: ActiveCategory[];
  isOpenNow: boolean;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(initial);
  const [lat, setLat] = useState(initial.lat);
  const [lng, setLng] = useState(initial.lng);
  const [categoryIds, setCategoryIds] = useState(initial.categoryIds);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setForm(initial);
    setLat(initial.lat);
    setLng(initial.lng);
    setCategoryIds(initial.categoryIds);
  }, [initial]);

  const categoryLabels = categoryLabelsForIds(categories, form.categoryIds, locale);

  const onCoordsChange = useCallback((coords: { lat: number; lng: number }) => {
    setLat(coords.lat);
    setLng(coords.lng);
  }, []);

  function resetEditState() {
    setForm(initial);
    setLat(initial.lat);
    setLng(initial.lng);
    setCategoryIds(initial.categoryIds);
    setError(null);
    setMessage(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (lat == null || lng == null) {
      setError(
        ar
          ? "حدد موقع المتجر على الخريطة."
          : "Set your store location on the map."
      );
      return;
    }
    if (categories.length > 0 && categoryIds.length === 0) {
      setError(
        ar ? "اختر فئة واحدة على الأقل." : "Select at least one category."
      );
      return;
    }

    const formData = new FormData(e.currentTarget);
    formData.set("lat", String(lat));
    formData.set("lng", String(lng));
    formData.set("serviceRadiusKm", String(form.serviceRadiusKm));
    categoryIds.forEach((id) => formData.append("categoryIds", id));

    startTransition(async () => {
      const result = await updateMerchantStoreSettingsAction(locale, formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(result.success ?? null);
      setEditing(false);
      router.refresh();
    });
  }

  if (!editing) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" onClick={() => setEditing(true)}>
            {ar ? "تعديل" : "Edit"}
          </Button>
        </div>

        {message && (
          <p className="rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">
            {message}
          </p>
        )}

        <Card>
          <CardContent className="p-4">
            <h3 className="mb-2 text-sm font-bold text-ink">
              {ar ? "بيانات التسجيل" : "Registration details"}
            </h3>
            <InfoRow label={ar ? "اسم المالك" : "Owner name"} value={form.ownerName || "—"} />
            <InfoRow
              label={ar ? "اسم المتجر" : "Shop / store name"}
              value={form.businessName}
            />
            <InfoRow
              label={ar ? "اسم المتجر (عربي)" : "Store name (Arabic)"}
              value={form.businessNameAr || "—"}
            />
            <InfoRow
              label={ar ? "رقم الجوال" : "Mobile number"}
              value={formatPhoneDisplay(form.phone)}
            />
            <InfoRow
              label={ar ? "البريد الإلكتروني" : "Email"}
              value={form.email || "—"}
            />
            <InfoRow
              label={ar ? "رقم السجل التجاري" : "Commercial registration number"}
              value={form.commercialRegistrationNumber || "—"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <h3 className="mb-2 text-sm font-bold text-ink">
              {ar ? "تفاصيل المتجر" : "Store details"}
            </h3>
            <InfoRow label={ar ? "المدينة" : "City"} value={form.city} />
            <InfoRow
              label={ar ? "العنوان" : "Address"}
              value={form.addressLine || "—"}
            />
            <InfoRow
              label={ar ? "الفئات" : "Categories"}
              value={categoryLabels.length ? categoryLabels.join(", ") : "—"}
            />
            <InfoRow
              label={ar ? "نوع هوية المالك" : "Owner ID type"}
              value={
                form.ownerIdType
                  ? merchantOwnerIdOptionLabel(
                      form.ownerIdType as MerchantOwnerIdType,
                      locale
                    )
                  : "—"
              }
            />
            <InfoRow
              label={ar ? "نوع تسجيل المتجر" : "Shop registration type"}
              value={
                form.shopRegistrationType
                  ? shopRegistrationTypeLabel(form.shopRegistrationType, locale)
                  : "—"
              }
            />
            <InfoRow
              label={ar ? "الموقع" : "Location"}
              value={`${form.lat.toFixed(5)}, ${form.lng.toFixed(5)}`}
            />
            <InfoRow
              label={ar ? "نطاق التوصيل" : "Delivery radius"}
              value={`${form.serviceRadiusKm} ${ar ? "كم" : "km"}`}
            />
            <div className="flex items-center justify-between py-3">
              <span className="text-sm text-ink-muted">
                {ar ? "مفتوح الآن" : "Open now"}
              </span>
              <Badge variant={isOpenNow ? "success" : "warn"}>
                {isOpenNow ? (ar ? "مفتوح" : "Open") : ar ? "مغلق" : "Closed"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <h3 className="mb-2 text-sm font-bold text-ink">
              {ar ? "إعدادات التوصيل" : "Delivery settings"}
            </h3>
            <InfoRow
              label={ar ? "رسوم التوصيل" : "Delivery fee"}
              value={formatSar(form.deliveryFeeSar, ar ? "ar-SA" : "en-SA")}
            />
            <InfoRow
              label={ar ? "الحد الأدنى للطلب" : "Minimum order"}
              value={formatSar(form.minOrderSar, ar ? "ar-SA" : "en-SA")}
            />
            <InfoRow
              label={ar ? "حد التوصيل المجاني" : "Free delivery threshold"}
              value={formatSar(
                form.freeDeliveryThresholdSar,
                ar ? "ar-SA" : "en-SA"
              )}
            />
            <InfoRow
              label={ar ? "وقت التوصيل المتوقع" : "Estimated delivery time"}
              value={`${form.avgDeliveryMinutes} ${ar ? "دقيقة" : "min"}`}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">
                {ar ? "المستندات والصور" : "Documents & photos"}
              </h3>
              <Link
                href={`/${locale}/merchant/onboarding`}
                className="text-sm font-bold text-brand hover:underline"
              >
                {ar ? "تحديث المستندات" : "Update documents"}
              </Link>
            </div>
            <DocLink
              label={merchantDocumentLabel("ownerId", locale)}
              url={form.documents.ownerIdUrl}
              ar={ar}
            />
            <DocLink
              label={merchantDocumentLabel("addressProof", locale)}
              url={form.documents.addressProofUrl}
              ar={ar}
            />
            <DocLink
              label={merchantDocumentLabel("commercialRegistration", locale)}
              url={form.documents.commercialRegistrationUrl}
              ar={ar}
            />
            <DocLink
              label={merchantDocumentLabel("municipalLicense", locale)}
              url={form.documents.municipalLicenseUrl}
              ar={ar}
            />
            <DocLink
              label={merchantDocumentLabel("shopOutsidePhoto", locale)}
              url={form.documents.shopOutsidePhotoUrl}
              ar={ar}
            />
            <DocLink
              label={merchantDocumentLabel("brandLogo", locale)}
              url={form.documents.brandLogoUrl}
              ar={ar}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            resetEditState();
            setEditing(false);
          }}
        >
          {ar ? "إلغاء" : "Cancel"}
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? (ar ? "جاري الحفظ…" : "Saving…") : ar ? "حفظ" : "Save"}
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <h3 className="text-sm font-bold text-ink">
            {ar ? "بيانات التسجيل" : "Registration details"}
          </h3>
          <label className="block">
            <span className={labelCls}>{ar ? "اسم المالك" : "Owner name"}</span>
            <input
              name="ownerName"
              required
              defaultValue={form.ownerName}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "اسم المتجر (إنجليزي)" : "Store name (English)"}
            </span>
            <input
              name="businessName"
              required
              defaultValue={form.businessName}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "اسم المتجر (عربي)" : "Store name (Arabic)"}
            </span>
            <input
              name="businessNameAr"
              defaultValue={form.businessNameAr ?? ""}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>{ar ? "رقم الجوال" : "Mobile number"}</span>
            <div className="flex overflow-hidden rounded-xl border border-line bg-surface-page">
              <span className="flex items-center border-e border-line bg-brand-light/40 px-3 text-sm font-bold text-brand">
                +966
              </span>
              <input
                name="phone"
                required
                inputMode="numeric"
                pattern="5[0-9]{8}"
                maxLength={9}
                defaultValue={form.phoneLocal}
                className="min-w-0 flex-1 px-3 py-2 text-sm outline-none"
              />
            </div>
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "البريد الإلكتروني (اختياري)" : "Email (optional)"}
            </span>
            <input
              name="email"
              type="email"
              defaultValue={form.email ?? ""}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "رقم السجل التجاري" : "Commercial registration number"}
            </span>
            <input
              name="commercialRegistrationNumber"
              defaultValue={form.commercialRegistrationNumber ?? ""}
              className={inputCls}
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-4">
          <h3 className="text-sm font-bold text-ink">
            {ar ? "تفاصيل المتجر" : "Store details"}
          </h3>
          <label className="block">
            <span className={labelCls}>{ar ? "المدينة" : "City"}</span>
            <input name="city" required defaultValue={form.city} className={inputCls} />
          </label>
          <label className="block">
            <span className={labelCls}>{ar ? "العنوان" : "Address line"}</span>
            <input
              name="addressLine"
              defaultValue={form.addressLine ?? ""}
              className={inputCls}
            />
          </label>
          {categories.length > 0 && (
            <MerchantCategoryMultiSelect
              locale={locale}
              categories={categories}
              selectedIds={categoryIds}
              onChange={setCategoryIds}
            />
          )}
          <div>
            <span className={labelCls}>{ar ? "نطاق التوصيل" : "Delivery radius"}</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() =>
                    setForm((current) => ({ ...current, serviceRadiusKm: km }))
                  }
                  className={`rounded-xl border p-3 text-center text-sm font-bold ${
                    form.serviceRadiusKm === km
                      ? "border-brand bg-brand-light text-brand"
                      : "border-line bg-surface-page"
                  }`}
                >
                  {km} {ar ? "كم" : "km"}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-4">
          <h3 className="text-sm font-bold text-ink">
            {ar ? "موقع المتجر" : "Store location"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>{ar ? "خط العرض" : "Latitude"}</span>
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) =>
                  setLat(e.target.value === "" ? 0 : Number(e.target.value))
                }
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className={labelCls}>{ar ? "خط الطول" : "Longitude"}</span>
              <input
                type="number"
                step="any"
                value={lng}
                onChange={(e) =>
                  setLng(e.target.value === "" ? 0 : Number(e.target.value))
                }
                className={inputCls}
              />
            </label>
          </div>
          <LocationMapSection
            locale={locale}
            lat={lat}
            lng={lng}
            onCoordsChange={onCoordsChange}
            searchContext="store"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <h3 className="sm:col-span-2 text-sm font-bold text-ink">
            {ar ? "إعدادات التوصيل" : "Delivery settings"}
          </h3>
          <label className="block">
            <span className={labelCls}>
              {ar ? "رسوم التوصيل (ر.س)" : "Delivery fee (SAR)"}
            </span>
            <input
              name="deliveryFeeSar"
              type="number"
              min={0}
              step="0.01"
              value={form.deliveryFeeSar}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  deliveryFeeSar: Number(e.target.value),
                }))
              }
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "الحد الأدنى (ر.س)" : "Min order (SAR)"}
            </span>
            <input
              name="minOrderSar"
              type="number"
              min={0}
              step="0.01"
              value={form.minOrderSar}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  minOrderSar: Number(e.target.value),
                }))
              }
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "حد التوصيل المجاني (ر.س)" : "Free delivery over (SAR)"}
            </span>
            <input
              name="freeDeliveryThresholdSar"
              type="number"
              min={0}
              step="0.01"
              value={form.freeDeliveryThresholdSar}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  freeDeliveryThresholdSar: Number(e.target.value),
                }))
              }
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>
              {ar ? "وقت التوصيل المتوقع (دقيقة)" : "Est. delivery time (min)"}
            </span>
            <input
              name="avgDeliveryMinutes"
              type="number"
              min={1}
              step={1}
              value={form.avgDeliveryMinutes}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  avgDeliveryMinutes: Number(e.target.value),
                }))
              }
              className={inputCls}
            />
          </label>
        </CardContent>
      </Card>

      <p className="text-sm text-ink-muted">
        {ar
          ? "لتحديث المستندات والصور، انتقل إلى صفحة التسجيل."
          : "To update documents and photos, go to the onboarding page."}{" "}
        <Link href={`/${locale}/merchant/onboarding`} className="font-bold text-brand">
          {ar ? "تحديث المستندات" : "Update documents"}
        </Link>
      </p>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
