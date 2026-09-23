import {
  AuthRoleCustomerIcon,
  AuthRoleDriverIcon,
  AuthRoleMerchantIcon,
} from "@/components/ajeeb/icons";
import type { RegistrationEntity } from "@/lib/auth/auth-ui-copy";

export type { RegistrationEntity };

const ENTITY_COPY: Record<
  RegistrationEntity,
  Record<
    "en" | "ar",
    { badge: string; title: string; description: string }
  >
> = {
  customer: {
    en: {
      badge: "Shop",
      title: "Create your shopper account",
      description:
        "Mobile is required. After verification you can browse nearby super markets and place orders.",
    },
    ar: {
      badge: "تسوق",
      title: "أنشئ حساب التسوق",
      description:
        "الجوال إلزامي. بعد التحقق يمكنك تصفح البقالات القريبة وتقديم الطلبات.",
    },
  },
  merchant: {
    en: {
      badge: "Store",
      title: "Create your store account",
      description:
        "Register your super market to receive orders and manage catalog and fulfilment.",
    },
    ar: {
      badge: "متجر",
      title: "أنشئ حساب متجرك",
      description:
        "سجّل بقالتك لاستلام الطلبات وإدارة المنتجات والتجهيز.",
    },
  },
  driver: {
    en: {
      badge: "Deliver",
      title: "Become a delivery partner",
      description:
        "Create a driver account to accept deliveries and update order status.",
    },
    ar: {
      badge: "توصيل",
      title: "انضم كشريك توصيل",
      description:
        "أنشئ حساب سائق لقبول التوصيلات وتحديث حالة الطلب.",
    },
  },
};

export function RegistrationEntityHeader({
  entity,
  locale,
}: {
  entity: RegistrationEntity;
  locale: string;
}) {
  const copy = ENTITY_COPY[entity][locale === "ar" ? "ar" : "en"];
  const Icon =
    entity === "merchant"
      ? AuthRoleMerchantIcon
      : entity === "driver"
        ? AuthRoleDriverIcon
        : AuthRoleCustomerIcon;

  return (
    <header className="mb-5 space-y-3">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ajeeb-lavender text-ajeeb">
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0 space-y-1">
          <span className="inline-flex rounded-full bg-ajeeb-lavender px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ajeeb">
            {copy.badge}
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-ajeeb-text">
            {copy.title}
          </h1>
        </div>
      </div>
      <p className="text-sm font-medium leading-relaxed text-ajeeb-muted">
        {copy.description}
      </p>
    </header>
  );
}
