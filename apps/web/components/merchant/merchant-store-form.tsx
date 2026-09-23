"use client";



import { useCallback, useState, useTransition } from "react";

import { LocationMapSection } from "@/components/customer/location-map-section";

import {

  MerchantDocumentUploadFields,

  MerchantStorePhotoUploadFields,

} from "@/components/merchant/merchant-document-upload-fields";

import { Button } from "@/components/ui/button";

import { MerchantShopTypeMultiSelect } from "@/components/merchant/merchant-shop-type-multi-select";

import type { ActiveShopType } from "@/server/queries/shop-types";

import type { ActiveCategory } from "@/server/queries/categories";

import { createMerchantStoreAction } from "@/server/actions/merchant-onboarding";

import { resolveNationalShortAddressAction } from "@/server/actions/national-address-search";



const inputCls =

  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";

const labelCls = "mb-1 block text-xs font-bold text-ink";

const readOnlyCls =

  "w-full rounded-xl border border-line bg-surface-page/80 px-3 py-2 text-sm text-ink-muted";



const RADIUS_OPTIONS = [5, 10, 15, 20];



export function MerchantStoreForm({

  locale,

  shopTypes,

  categories,

  commercialRegistrationNumber = "",

  defaultBusinessName = "",

  defaultPhoneLocal = "",

  defaultShopTypeIds = [],

  defaultCategoryId = "",

  lockRegistrationFields = false,

}: {

  locale: string;

  shopTypes: ActiveShopType[];

  categories: ActiveCategory[];

  commercialRegistrationNumber?: string;

  defaultBusinessName?: string;

  defaultPhoneLocal?: string;

  defaultShopTypeIds?: string[];

  defaultCategoryId?: string;

  lockRegistrationFields?: boolean;

}) {

  const ar = locale === "ar";

  const [lat, setLat] = useState<number | null>(null);

  const [lng, setLng] = useState<number | null>(null);

  const [shortAddress, setShortAddress] = useState("");

  const [city, setCity] = useState("Riyadh");

  const [addressLine, setAddressLine] = useState("");

  const [locationResolved, setLocationResolved] = useState(false);

  const [shortAddressError, setShortAddressError] = useState<string | null>(null);

  const [radius, setRadius] = useState(10);

  const [shopTypeIds, setShopTypeIds] = useState<string[]>(defaultShopTypeIds);

  const [categoryId, setCategoryId] = useState(defaultCategoryId);

  const [error, setError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const [isLocating, startLocate] = useTransition();



  const onCoordsChange = useCallback((coords: { lat: number; lng: number }) => {

    setLat(coords.lat);

    setLng(coords.lng);

    setError(null);

  }, []);



  function handleShortAddressSearch() {

    const code = shortAddress.trim();

    if (!code) return;



    setShortAddressError(null);

    startLocate(async () => {

      const result = await resolveNationalShortAddressAction(locale, code);

      if ("error" in result) {

        setShortAddressError(result.error);

        setLocationResolved(false);

        return;

      }



      setShortAddress(result.shortCode);

      setLat(result.lat);

      setLng(result.lng);

      setCity(result.city);

      setAddressLine(result.addressLine);

      setLocationResolved(true);

      setError(null);

    });

  }



  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {

    e.preventDefault();

    if (!locationResolved || lat == null || lng == null) {

      setError(

        ar

          ? "ابحث عن موقع متجرك باستخدام العنوان القصير (العنوان الوطني)."

          : "Find your store location using the National Address short code."

      );

      return;

    }

    if (shopTypes.length > 0 && shopTypeIds.length === 0) {

      setError(

        ar ? "اختر نوع متجر واحد على الأقل." : "Select at least one shop type."

      );

      return;

    }

    if (!categoryId) {

      setError(

        ar
          ? "اختر قسم متجرك — هذا يساعد العملاء على العثور عليك عند التصفح حسب القسم."
          : "Select your store's category — this is how customers find you when browsing by category."

      );

      return;

    }

    setError(null);

    const formData = new FormData(e.currentTarget);

    formData.set("lat", String(lat));

    formData.set("lng", String(lng));

    formData.set("city", city);

    formData.set("addressLine", addressLine);

    formData.set("nationalAddressShortCode", shortAddress.trim().toUpperCase());

    formData.set("serviceRadiusKm", String(radius));

    formData.set("categoryId", categoryId);

    startTransition(async () => {

      const result = await createMerchantStoreAction(locale, formData);

      if (result?.error) setError(result.error);

    });

  }



  return (

    <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-6">

      <section className="space-y-3 rounded-[20px] border border-line bg-surface p-4">

        <h2 className="text-sm font-bold text-ink">

          {ar ? "معلومات المتجر" : "Store details"}

        </h2>

        <label className="block">

          <span className={labelCls}>{ar ? "اسم المتجر (إنجليزي)" : "Store name (English)"}</span>

          <input

            name="businessName"

            required

            defaultValue={defaultBusinessName}

            className={inputCls}

          />

        </label>

        <label className="block">

          <span className={labelCls}>{ar ? "اسم المتجر (عربي)" : "Store name (Arabic)"}</span>

          <input name="businessNameAr" className={inputCls} />

        </label>

        <label className="block">

          <span className={labelCls}>{ar ? "رقم الجوال" : "Phone"}</span>

          {defaultPhoneLocal ? (

            <div className="flex overflow-hidden rounded-xl border border-line bg-surface-page">

              <span className="flex items-center border-e border-line bg-brand-light/40 px-3 text-sm font-bold text-brand">

                +966

              </span>

              <input

                name="phone"

                required

                readOnly={lockRegistrationFields}

                defaultValue={defaultPhoneLocal}

                className={`min-w-0 flex-1 px-3 py-2 text-sm ${

                  lockRegistrationFields ? "text-ink-muted" : ""

                }`}

              />

            </div>

          ) : (

            <input

              name="phone"

              required

              placeholder="5XXXXXXXX"

              className={inputCls}

            />

          )}

        </label>

        <label className="block">

          <span className={labelCls}>

            {ar ? "رقم السجل التجاري" : "Commercial registration number"}

          </span>

          <input

            name="commercialRegistrationNumber"

            readOnly={lockRegistrationFields && Boolean(commercialRegistrationNumber)}

            defaultValue={commercialRegistrationNumber}

            placeholder={ar ? "مثال: 1010123456" : "e.g. 1010123456"}

            className={`${inputCls} ${

              lockRegistrationFields && commercialRegistrationNumber

                ? "text-ink-muted"

                : ""

            }`}

          />

        </label>

        {categories.length > 0 && (

          <label className="block">

            <span className={labelCls}>
              {ar ? "قسم المتجر" : "Store category"}
            </span>

            <select
              name="categoryId"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={inputCls}
            >
              <option value="" disabled>
                {ar ? "اختر القسم الأنسب لمتجرك" : "Choose the closest match for your store"}
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {ar ? category.name_ar : category.name_en}
                </option>
              ))}
            </select>

            <p className="mt-1 text-xs text-ink-muted">
              {ar
                ? "يساعد هذا العملاء على العثور على متجرك عند التصفح حسب القسم."
                : "This is how customers find your store when browsing by category."}
            </p>

          </label>

        )}

        {shopTypes.length > 0 && (

          <MerchantShopTypeMultiSelect

            locale={locale}

            shopTypes={shopTypes}

            selectedIds={shopTypeIds}

            onChange={setShopTypeIds}

          />

        )}

      </section>



      <MerchantDocumentUploadFields locale={locale} />



      <MerchantStorePhotoUploadFields locale={locale} />



      <section className="space-y-3 rounded-[20px] border border-line bg-surface p-4">

        <h2 className="text-sm font-bold text-ink">

          {ar ? "موقع المتجر (العنوان الوطني)" : "Store location (National Address)"}

        </h2>

        <p className="text-xs font-medium leading-relaxed text-ink-muted">

          {ar

            ? "أدخل العنوان القصير من وثيقة العنوان الوطني (سبل) — 4 حروف + 4 أرقام مثل RRME3911 — ثم اضغط «عرض على الخريطة»."

            : "Enter the short address from your SPL National Address document — 4 letters + 4 digits, e.g. RRME3911 — then click “Show on map”."}

        </p>



        <label className="block">

          <span className={labelCls}>

            {ar ? "العنوان القصير (العنوان الوطني)" : "Short address (National Address)"}

          </span>

          <div className="flex flex-col gap-2 sm:flex-row">

            <input

              type="text"

              value={shortAddress}

              onChange={(e) => {

                setShortAddress(e.target.value.toUpperCase());

                setShortAddressError(null);

                setLocationResolved(false);

              }}

              placeholder={ar ? "مثال: RRME3911" : "e.g. RRME3911"}

              maxLength={12}

              className={`min-w-0 flex-1 uppercase ${inputCls}`}

              autoComplete="off"

              spellCheck={false}

            />

            <button

              type="button"

              onClick={handleShortAddressSearch}

              disabled={isLocating || !shortAddress.trim()}

              className="rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"

            >

              {isLocating

                ? ar

                  ? "جاري البحث…"

                  : "Searching…"

                : ar

                  ? "عرض على الخريطة"

                  : "Show on map"}

            </button>

          </div>

        </label>



        {shortAddressError && (

          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">

            {shortAddressError}

          </p>

        )}



        {locationResolved && (

          <div className="grid gap-3 sm:grid-cols-2">

            <label className="block">

              <span className={labelCls}>{ar ? "المدينة" : "City"}</span>

              <input name="city" readOnly value={city} className={readOnlyCls} />

            </label>

            <label className="block sm:col-span-2">

              <span className={labelCls}>{ar ? "العنوان الكامل" : "Full address"}</span>

              <input

                name="addressLine"

                readOnly

                value={addressLine}

                className={readOnlyCls}

              />

            </label>

            <label className="block">

              <span className={labelCls}>{ar ? "خط العرض" : "Latitude"}</span>

              <input

                readOnly

                value={lat?.toFixed(6) ?? ""}

                className={readOnlyCls}

                aria-readonly

              />

            </label>

            <label className="block">

              <span className={labelCls}>{ar ? "خط الطول" : "Longitude"}</span>

              <input

                readOnly

                value={lng?.toFixed(6) ?? ""}

                className={readOnlyCls}

                aria-readonly

              />

            </label>

          </div>

        )}



        <input type="hidden" name="nationalAddressShortCode" value={shortAddress.trim().toUpperCase()} />



        <LocationMapSection

          locale={locale}

          lat={lat}

          lng={lng}

          onCoordsChange={onCoordsChange}

          searchContext="store"

          enableLocationSearch={false}

          readOnly

        />

      </section>



      <section className="space-y-3 rounded-[20px] border border-line bg-surface p-4">

        <h2 className="text-sm font-bold text-ink">

          {ar ? "نطاق التوصيل" : "Delivery radius"}

        </h2>

        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:grid-cols-4">

          {RADIUS_OPTIONS.map((km) => (

            <button

              key={km}

              type="button"

              onClick={() => setRadius(km)}

              className={`rounded-xl border p-3 text-center text-sm font-bold ${

                radius === km

                  ? "border-brand bg-brand-light text-brand"

                  : "border-line bg-surface-page"

              }`}

            >

              {km} {ar ? "كم" : "km"}

            </button>

          ))}

        </div>

        <div className="grid gap-3 sm:grid-cols-3">

          <label className="block">

            <span className={labelCls}>{ar ? "رسوم التوصيل" : "Delivery fee (SAR)"}</span>

            <input name="deliveryFeeSar" type="number" min={0} step="0.01" defaultValue={0} className={inputCls} />

          </label>

          <label className="block">

            <span className={labelCls}>{ar ? "الحد الأدنى" : "Min order (SAR)"}</span>

            <input name="minOrderSar" type="number" min={0} step="0.01" defaultValue={0} className={inputCls} />

          </label>

          <label className="block">

            <span className={labelCls}>{ar ? "حد التوصيل المجاني" : "Free delivery over (SAR)"}</span>

            <input name="freeDeliveryThresholdSar" type="number" min={0} step="0.01" defaultValue={0} className={inputCls} />

          </label>

        </div>

      </section>



      <p className="text-xs text-ink-muted">

        {ar

          ? "سيبقى متجرك قيد المراجعة حتى تعتمد الإدارة مستنداتك."

          : "Your store stays under review until admin approves your documents."}

      </p>



      {error && (

        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">

          {error}

        </p>

      )}



      <Button type="submit" disabled={isPending} className="w-full">

        {isPending

          ? ar

            ? "جاري الإنشاء…"

            : "Creating…"

          : ar

            ? "إنشاء المتجر"

            : "Create store"}

      </Button>

    </form>

  );

}


