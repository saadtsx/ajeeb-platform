import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createProofDownloadUrl } from "@/server/queries/deliveries";
import { attachCustomerVisibility } from "@/server/queries/merchant-visibility";
import type {
  CustomerVisibilityInput,
  CustomerVisibilityReadiness,
} from "@/lib/merchants/customer-visibility-readiness";

async function countTable(table: string, filter?: { column: string; value: string }) {
  const supabase = await createClient();
  let query = supabase.from(table).select("*", { count: "exact", head: true });
  if (filter) query = query.eq(filter.column, filter.value);
  const { count } = await query;
  return count ?? 0;
}

export type AdminDashboardMetrics = {
  totalMerchants: number;
  activeMerchants: number;
  pendingMerchants: number;
  totalOrders: number;
  completedOrders: number;
  activeDrivers: number;
  totalProducts: number;
  totalCustomers: number;
};

export async function getAdminDashboardMetrics(): Promise<AdminDashboardMetrics> {
  const [
    totalMerchants,
    activeMerchants,
    pendingMerchants,
    totalOrders,
    completedOrders,
    activeDrivers,
    totalProducts,
    totalCustomers,
  ] = await Promise.all([
    countTable("merchants"),
    countTable("merchants", { column: "status", value: "active" }),
    countTable("merchants", { column: "status", value: "pending" }),
    countTable("orders"),
    countTable("orders", { column: "status", value: "delivered" }),
    countTable("drivers", { column: "status", value: "active" }),
    countTable("merchant_products"),
    countTable("users", { column: "role", value: "customer" }),
  ]);

  return {
    totalMerchants,
    activeMerchants,
    pendingMerchants,
    totalOrders,
    completedOrders,
    activeDrivers,
    totalProducts,
    totalCustomers,
  };
}

export type AdminRecentOrder = {
  id: string;
  orderNumber: string;
  status: string;
  totalSar: number;
  createdAt: string;
  merchantName: string;
  customerName: string;
};

export async function getAdminRecentOrders(limit = 8): Promise<AdminRecentOrder[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_sar, created_at, merchants(business_name), users:customer_id(full_name)"
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const merchant = r.merchants as { business_name?: string } | null;
    const customer = r.users as { full_name?: string } | null;
    return {
      id: r.id as string,
      orderNumber: r.order_number as string,
      status: r.status as string,
      totalSar: Number(r.total_sar),
      createdAt: r.created_at as string,
      merchantName: merchant?.business_name ?? "—",
      customerName: customer?.full_name ?? "—",
    };
  });
}

export type AdminRecentMerchant = {
  id: string;
  businessName: string;
  city: string;
  status: string;
  createdAt: string;
};

export async function getAdminRecentMerchants(
  limit = 6
): Promise<AdminRecentMerchant[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("merchants")
    .select("id, business_name, city, status, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      businessName: r.business_name as string,
      city: r.city as string,
      status: r.status as string,
      createdAt: r.created_at as string,
    };
  });
}

export type AdminMerchantRow = {
  id: string;
  businessName: string;
  ownerName: string | null;
  ownerEmail: string | null;
  status: string;
  isOpen: boolean;
  city: string;
  serviceRadiusKm: number;
  deliveryFeeSar: number;
  minOrderSar: number;
  productsCount: number;
  availableProductsCount: number;
  ordersCount: number;
  isSubscriptionActive: boolean;
  subscriptionStatus: string | null;
  visibilityInput: CustomerVisibilityInput;
  visibility: CustomerVisibilityReadiness;
};

export async function getAdminMerchants(): Promise<AdminMerchantRow[]> {
  const supabase = await createClient();

  const [{ data: merchants }, { data: orders }, { data: subs }] =
    await Promise.all([
      supabase
        .from("merchants")
        .select(
          `id, business_name, city, status, service_radius_km, delivery_fee_sar,
           min_order_sar, is_subscription_active, created_at, owner_user_id, category_id,
           users:owner_user_id(full_name, email)`
        )
        .order("business_name"),
      supabase.from("orders").select("merchant_id"),
      supabase.from("subscriptions").select("merchant_id, status"),
    ]);

  const orderCounts = new Map<string, number>();
  for (const o of orders ?? []) {
    const id = (o as { merchant_id: string }).merchant_id;
    orderCounts.set(id, (orderCounts.get(id) ?? 0) + 1);
  }

  const subStatus = new Map<string, string>();
  for (const s of subs ?? []) {
    const row = s as { merchant_id: string; status: string };
    subStatus.set(row.merchant_id, row.status);
  }

  const openResults = await Promise.all(
    (merchants ?? []).map(async (m) => {
      const id = (m as { id: string }).id;
      const { data: open } = await supabase.rpc("is_merchant_open", {
        p_merchant_id: id,
      } as never);
      return { id, isOpen: Boolean(open) };
    })
  );
  const openMap = new Map(openResults.map((r) => [r.id, r.isOpen]));

  const baseRows = (merchants ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const owner = r.users as { full_name?: string; email?: string } | null;
    const id = r.id as string;
    return {
      id,
      businessName: r.business_name as string,
      ownerName: owner?.full_name ?? null,
      ownerEmail: owner?.email ?? null,
      status: r.status as string,
      isOpen: openMap.get(id) ?? false,
      city: r.city as string,
      serviceRadiusKm: Number(r.service_radius_km),
      deliveryFeeSar: Number(r.delivery_fee_sar),
      minOrderSar: Number(r.min_order_sar),
      ordersCount: orderCounts.get(id) ?? 0,
      isSubscriptionActive: Boolean(r.is_subscription_active),
      subscriptionStatus: subStatus.get(id) ?? null,
      hasCategory: r.category_id != null,
    };
  });

  return attachCustomerVisibility(baseRows);
}

export type AdminMerchantReview = {
  id: string;
  businessName: string;
  businessNameAr: string | null;
  phone: string;
  email: string | null;
  city: string;
  addressLine: string | null;
  commercialRegistrationNumber: string | null;
  status: string;
  adminNote: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerIdType: string | null;
  shopRegistrationType: string | null;
  ownerIdViewUrl: string | null;
  ownerIdDownloadUrl: string | null;
  addressProofViewUrl: string | null;
  addressProofDownloadUrl: string | null;
  commercialRegistrationViewUrl: string | null;
  commercialRegistrationDownloadUrl: string | null;
  municipalLicenseViewUrl: string | null;
  municipalLicenseDownloadUrl: string | null;
  shopOutsidePhotoViewUrl: string | null;
  shopOutsidePhotoDownloadUrl: string | null;
  brandLogoViewUrl: string | null;
  brandLogoDownloadUrl: string | null;
  createdAt: string;
};

async function signedMerchantDocUrl(
  path: string | null,
  downloadName?: string
): Promise<string | null> {
  if (!path) return null;
  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("merchant-documents")
    .createSignedUrl(
      path,
      3600,
      downloadName ? { download: downloadName } : undefined
    );
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function getAdminMerchantReview(
  merchantId: string
): Promise<AdminMerchantReview | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchants")
    .select(
      `id, business_name, business_name_ar, phone, email, city, address_line,
       commercial_registration_number, status, admin_note, owner_id_type,
       shop_registration_type, national_id_url, address_proof_url,
       shop_registration_url, municipal_license_url, shop_outside_photo_url,
       logo_url, created_at,
       users:owner_user_id(full_name, email)`
    )
    .eq("id", merchantId)
    .maybeSingle();

  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  const owner = r.users as { full_name?: string; email?: string } | null;
  const ownerPath = (r.national_id_url as string | null) ?? null;
  const addressPath = (r.address_proof_url as string | null) ?? null;
  const commercialPath = (r.shop_registration_url as string | null) ?? null;
  const municipalPath = (r.municipal_license_url as string | null) ?? null;
  const shopOutsidePath = (r.shop_outside_photo_url as string | null) ?? null;
  const brandLogoPath = (r.logo_url as string | null) ?? null;
  const [
    ownerIdViewUrl,
    ownerIdDownloadUrl,
    addressProofViewUrl,
    addressProofDownloadUrl,
    commercialRegistrationViewUrl,
    commercialRegistrationDownloadUrl,
    municipalLicenseViewUrl,
    municipalLicenseDownloadUrl,
    shopOutsidePhotoViewUrl,
    shopOutsidePhotoDownloadUrl,
    brandLogoViewUrl,
    brandLogoDownloadUrl,
  ] = await Promise.all([
    signedMerchantDocUrl(ownerPath),
    signedMerchantDocUrl(ownerPath, "owner-id"),
    signedMerchantDocUrl(addressPath),
    signedMerchantDocUrl(addressPath, "address-proof"),
    signedMerchantDocUrl(commercialPath),
    signedMerchantDocUrl(commercialPath, "commercial-registration"),
    signedMerchantDocUrl(municipalPath),
    signedMerchantDocUrl(municipalPath, "municipal-license"),
    signedMerchantDocUrl(shopOutsidePath),
    signedMerchantDocUrl(shopOutsidePath, "shop-outside"),
    signedMerchantDocUrl(brandLogoPath),
    signedMerchantDocUrl(brandLogoPath, "brand-logo"),
  ]);

  return {
    id: r.id as string,
    businessName: r.business_name as string,
    businessNameAr: (r.business_name_ar as string | null) ?? null,
    phone: r.phone as string,
    email: (r.email as string | null) ?? null,
    city: r.city as string,
    addressLine: (r.address_line as string | null) ?? null,
    commercialRegistrationNumber:
      (r.commercial_registration_number as string | null) ?? null,
    status: r.status as string,
    adminNote: (r.admin_note as string | null) ?? null,
    ownerName: owner?.full_name ?? null,
    ownerEmail: owner?.email ?? null,
    ownerIdType: (r.owner_id_type as string | null) ?? null,
    shopRegistrationType: (r.shop_registration_type as string | null) ?? null,
    ownerIdViewUrl,
    ownerIdDownloadUrl,
    addressProofViewUrl,
    addressProofDownloadUrl,
    commercialRegistrationViewUrl,
    commercialRegistrationDownloadUrl,
    municipalLicenseViewUrl,
    municipalLicenseDownloadUrl,
    shopOutsidePhotoViewUrl,
    shopOutsidePhotoDownloadUrl,
    brandLogoViewUrl,
    brandLogoDownloadUrl,
    createdAt: r.created_at as string,
  };
}

export type AdminOrderRow = {
  id: string;
  orderNumber: string;
  customerName: string;
  merchantName: string;
  driverName: string | null;
  status: string;
  totalSar: number;
  paymentMethod: string;
  createdAt: string;
  deliveryStatus: string | null;
  proofDownloadUrl: string | null;
};

export async function getAdminOrders(): Promise<AdminOrderRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, total_sar, payment_method, created_at,
      users:customer_id(full_name),
      merchants(business_name),
      deliveries(status, proof_image_url, drivers(full_name))
    `
    )
    .order("created_at", { ascending: false })
    .limit(100);

  return Promise.all(
    (data ?? []).map(async (row) => {
      const r = row as Record<string, unknown>;
      const merchant = r.merchants as { business_name?: string } | null;
      const customer = r.users as { full_name?: string } | null;
      const deliveries = r.deliveries as
        | {
            status?: string;
            proof_image_url?: string | null;
            drivers?: { full_name?: string } | null;
          }
        | Array<{
            status?: string;
            proof_image_url?: string | null;
            drivers?: { full_name?: string } | null;
          }>
        | null;
      const delivery = Array.isArray(deliveries) ? deliveries[0] : deliveries;
      const driver = delivery?.drivers as { full_name?: string } | null;

      const proofPath = delivery?.proof_image_url ?? null;
      const proofDownloadUrl = proofPath
        ? await createProofDownloadUrl(proofPath, r.order_number as string)
        : null;

      return {
        id: r.id as string,
        orderNumber: r.order_number as string,
        customerName: customer?.full_name ?? "—",
        merchantName: merchant?.business_name ?? "—",
        driverName: driver?.full_name ?? null,
        status: r.status as string,
        totalSar: Number(r.total_sar),
        paymentMethod: r.payment_method as string,
        createdAt: r.created_at as string,
        deliveryStatus: delivery?.status ?? null,
        proofDownloadUrl,
      };
    })
  );
}

export type AdminDriverRow = {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  isAvailable: boolean;
  assignedCount: number;
  completedCount: number;
};

export async function getAdminDrivers(): Promise<AdminDriverRow[]> {
  const supabase = await createClient();
  const [{ data: drivers }, { data: deliveries }] = await Promise.all([
    supabase
      .from("drivers")
      .select("id, full_name, phone, status, is_available")
      .order("full_name"),
    supabase.from("deliveries").select("driver_id, status"),
  ]);

  const assigned = new Map<string, number>();
  const completed = new Map<string, number>();
  for (const d of deliveries ?? []) {
    const row = d as { driver_id: string; status: string };
    if (row.status === "delivered") {
      completed.set(row.driver_id, (completed.get(row.driver_id) ?? 0) + 1);
    } else if (row.status !== "failed_delivery") {
      assigned.set(row.driver_id, (assigned.get(row.driver_id) ?? 0) + 1);
    }
  }

  return (drivers ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const id = r.id as string;
    return {
      id,
      fullName: r.full_name as string,
      phone: r.phone as string,
      status: r.status as string,
      isAvailable: Boolean(r.is_available),
      assignedCount: assigned.get(id) ?? 0,
      completedCount: completed.get(id) ?? 0,
    };
  });
}

export type AdminProductRow = {
  id: string;
  name: string;
  merchantName: string;
  categoryName: string | null;
  priceSar: number;
  isAvailable: boolean;
};

export async function getAdminProducts(): Promise<AdminProductRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("merchant_products")
    .select(
      `
      id, name_ar, name_en, price_sar, is_available,
      merchants(business_name),
      product_master(categories(name_ar, name_en))
    `
    )
    .order("updated_at", { ascending: false })
    .limit(100);

  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const merchant = r.merchants as { business_name?: string } | null;
    const pm = r.product_master as {
      categories?: { name_ar: string; name_en: string } | null;
    } | null;
    const category = pm?.categories;
    return {
      id: r.id as string,
      name: (r.name_en as string) || (r.name_ar as string),
      merchantName: merchant?.business_name ?? "—",
      categoryName: category?.name_en ?? null,
      priceSar: Number(r.price_sar),
      isAvailable: r.is_available !== false,
    };
  });
}

export type AdminCategoryRow = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  productsCount: number;
};

export async function getAdminCategories(): Promise<AdminCategoryRow[]> {
  const supabase = await createClient();
  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name_ar, name_en, is_active")
      .order("sort_order"),
    supabase.from("product_master").select("category_id"),
  ]);

  const counts = new Map<string, number>();
  for (const p of products ?? []) {
    const cid = (p as { category_id: string | null }).category_id;
    if (cid) counts.set(cid, (counts.get(cid) ?? 0) + 1);
  }

  return (categories ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const id = r.id as string;
    return {
      id,
      slug: r.slug as string,
      nameAr: r.name_ar as string,
      nameEn: r.name_en as string,
      isActive: Boolean(r.is_active),
      productsCount: counts.get(id) ?? 0,
    };
  });
}

export async function getAdminOrderStatusBreakdown(): Promise<
  Array<{ status: string; count: number }>
> {
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("status");

  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const status = (row as { status: string }).status;
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count);
}

export type AdminSubscriptionRow = {
  rowKey: string;
  subscriptionId: string | null;
  merchantId: string;
  merchantStatus: string;
  merchantName: string;
  plan: string;
  status: string;
  priceSar: number;
  startsAt: string | null;
  endsAt: string | null;
  isMerchantSubscriptionActive: boolean;
  visibilityInput: CustomerVisibilityInput;
  visibility: CustomerVisibilityReadiness;
};

export async function getAdminSubscriptions(): Promise<AdminSubscriptionRow[]> {
  const supabase = await createClient();

  const [{ data: merchants }, { data: subscriptions }] = await Promise.all([
    supabase
      .from("merchants")
      .select(
        "id, business_name, status, is_subscription_active, service_radius_km, created_at, category_id"
      )
      .order("business_name"),
    supabase
      .from("subscriptions")
      .select("id, merchant_id, plan, status, price_sar, starts_at, ends_at, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const latestSubByMerchant = new Map<
    string,
    {
      id: string;
      plan: string;
      status: string;
      price_sar: number | string;
      starts_at: string;
      ends_at: string | null;
    }
  >();

  for (const row of subscriptions ?? []) {
    const sub = row as {
      id: string;
      merchant_id: string;
      plan: string;
      status: string;
      price_sar: number | string;
      starts_at: string;
      ends_at: string | null;
    };
    if (!latestSubByMerchant.has(sub.merchant_id)) {
      latestSubByMerchant.set(sub.merchant_id, sub);
    }
  }

  const merchantsList = merchants ?? [];
  const visibilityById = new Map(
    (
      await attachCustomerVisibility(
        merchantsList.map((row) => {
          const m = row as {
            id: string;
            status: string;
            is_subscription_active: boolean;
            service_radius_km: number;
            category_id: string | null;
          };
          return {
            id: m.id,
            status: m.status,
            isSubscriptionActive: Boolean(m.is_subscription_active),
            serviceRadiusKm: Number(m.service_radius_km),
            hasCategory: m.category_id != null,
          };
        })
      )
    ).map((row) => [row.id, row])
  );

  return merchantsList.map((row) => {
    const m = row as {
      id: string;
      business_name: string;
      status: string;
      is_subscription_active: boolean;
    };
    const sub = latestSubByMerchant.get(m.id);
    const vis = visibilityById.get(m.id);
    if (!vis) {
      throw new Error(`Missing customer visibility for merchant ${m.id}`);
    }

    return {
      rowKey: sub?.id ?? m.id,
      subscriptionId: sub?.id ?? null,
      merchantId: m.id,
      merchantStatus: m.status,
      merchantName: m.business_name,
      plan: sub?.plan ?? "monthly",
      status: sub?.status ?? "none",
      priceSar: sub ? Number(sub.price_sar) : 100,
      startsAt: sub?.starts_at ?? null,
      endsAt: sub?.ends_at ?? null,
      isMerchantSubscriptionActive: Boolean(m.is_subscription_active),
      visibilityInput: vis.visibilityInput,
      visibility: vis.visibility,
    };
  });
}

export type AdminPendingMerchant = {
  id: string;
  businessName: string;
  businessNameAr: string | null;
  phone: string;
  email: string | null;
  city: string;
  addressLine: string | null;
  commercialRegistrationNumber: string | null;
  serviceRadiusKm: number;
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  ownerIdType: string | null;
  shopRegistrationType: string | null;
  ownerIdDownloadUrl: string | null;
  addressProofDownloadUrl: string | null;
  commercialRegistrationDownloadUrl: string | null;
  municipalLicenseDownloadUrl: string | null;
  shopOutsidePhotoDownloadUrl: string | null;
  brandLogoDownloadUrl: string | null;
  createdAt: string;
  categoryName: string | null;
};

export async function getAdminPendingMerchants(): Promise<AdminPendingMerchant[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("merchants")
    .select(
      `id, business_name, business_name_ar, phone, email, city, address_line,
       commercial_registration_number, service_radius_km, delivery_fee_sar,
       min_order_sar, free_delivery_threshold_sar, owner_id_type, shop_registration_type,
       national_id_url, address_proof_url, shop_registration_url, municipal_license_url,
       shop_outside_photo_url, logo_url, created_at,
       users:owner_user_id(full_name, email, phone),
       category:categories(name_en, name_ar)`
    )
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  const rows = await Promise.all(
    (data ?? []).map(async (row) => {
      const r = row as Record<string, unknown>;
      const owner = r.users as {
        full_name?: string;
        email?: string;
        phone?: string;
      } | null;
      const categoryRaw = r.category as
        | { name_en?: string; name_ar?: string }
        | { name_en?: string; name_ar?: string }[]
        | null;
      const category = Array.isArray(categoryRaw) ? categoryRaw[0] : categoryRaw;
      const [
        ownerIdDownloadUrl,
        addressProofDownloadUrl,
        commercialRegistrationDownloadUrl,
        municipalLicenseDownloadUrl,
        shopOutsidePhotoDownloadUrl,
        brandLogoDownloadUrl,
      ] = await Promise.all([
        signedMerchantDocUrl(r.national_id_url as string | null),
        signedMerchantDocUrl(r.address_proof_url as string | null),
        signedMerchantDocUrl(r.shop_registration_url as string | null),
        signedMerchantDocUrl(r.municipal_license_url as string | null),
        signedMerchantDocUrl(r.shop_outside_photo_url as string | null),
        signedMerchantDocUrl(r.logo_url as string | null),
      ]);

      return {
        id: r.id as string,
        businessName: r.business_name as string,
        businessNameAr: (r.business_name_ar as string | null) ?? null,
        phone: r.phone as string,
        email: (r.email as string | null) ?? null,
        city: r.city as string,
        addressLine: (r.address_line as string | null) ?? null,
        commercialRegistrationNumber:
          (r.commercial_registration_number as string | null) ?? null,
        serviceRadiusKm: Number(r.service_radius_km),
        deliveryFeeSar: Number(r.delivery_fee_sar),
        minOrderSar: Number(r.min_order_sar),
        freeDeliveryThresholdSar: Number(r.free_delivery_threshold_sar),
        ownerName: owner?.full_name ?? null,
        ownerEmail: owner?.email ?? null,
        ownerPhone: owner?.phone ?? null,
        ownerIdType: (r.owner_id_type as string | null) ?? null,
        shopRegistrationType: (r.shop_registration_type as string | null) ?? null,
        ownerIdDownloadUrl,
        addressProofDownloadUrl,
        commercialRegistrationDownloadUrl,
        municipalLicenseDownloadUrl,
        shopOutsidePhotoDownloadUrl,
        brandLogoDownloadUrl,
        createdAt: r.created_at as string,
        categoryName: category?.name_en ?? null,
      };
    })
  );

  return rows;
}
