export type AuthRoleTab = "customer" | "merchant" | "driver";

export type RegistrationEntity = AuthRoleTab;

type LocaleCopy = { en: string; ar: string };

const ROLE_SEGMENT: Record<
  AuthRoleTab,
  {
    label: LocaleCopy;
    panelTitle: LocaleCopy;
    panelBody: LocaleCopy;
    context: LocaleCopy;
    joinAction: LocaleCopy;
    destination: LocaleCopy;
    capabilities: { title: LocaleCopy; body: LocaleCopy }[];
  }
> = {
  customer: {
    label: {
      en: "Customer",
      ar: "عميل",
    },
    panelTitle: { en: "Your nearby super market, online", ar: "بقالة حيّك، أونلاين" },
    panelBody: {
      en: "Order from stores around you. Pay cash or POS on delivery. Ajeeb does not collect the payment.",
      ar: "اطلب من المتاجر القريبة. ادفع نقداً أو شبكة عند الاستلام. عجيب لا يستلم المبلغ.",
    },
    context: {
      en: "Shop nearby super markets and place orders.",
      ar: "تسوّق من البقالات القريبة وقدّم طلبك.",
    },
    joinAction: {
      en: "Create your shopper account",
      ar: "أنشئ حساب التسوق",
    },
    destination: { en: "Home · Nearby stores", ar: "الرئيسية · المتاجر القريبة" },
    capabilities: [
      {
        title: { en: "Nearby stores in your area", ar: "متاجر قريبة في منطقتك" },
        body: {
          en: "Browse super markets that can reach your current location.",
          ar: "تصفح البقالات التي تصل إلى موقعك الحالي.",
        },
      },
      {
        title: {
          en: "Cash or POS when the order arrives",
          ar: "نقداً أو شبكة عند وصول الطلب",
        },
        body: {
          en: "The merchant POS issues the invoice. Ajeeb does not collect payment.",
          ar: "جهاز شبكة التاجر يصدر الفاتورة. عجيب لا يستلم المبلغ.",
        },
      },
      {
        title: {
          en: "After sign-in you continue shopping",
          ar: "بعد تسجيل الدخول تتابع التسوق",
        },
        body: {
          en: "Your basket stays on this device.",
          ar: "سلتك محفوظة على هذا الجهاز.",
        },
      },
    ],
  },
  merchant: {
    label: {
      en: "Shop Keeper",
      ar: "صاحب متجر",
    },
    panelTitle: { en: "Run your super market on Ajeeb", ar: "أدِر بقالتك على عجيب" },
    panelBody: {
      en: "Manage incoming orders, catalog, and fulfilment from one place.",
      ar: "أدِر الطلبات الواردة والمنتجات والتجهيز من مكان واحد.",
    },
    context: {
      en: "Manage your super market and incoming orders.",
      ar: "أدِر بقالتك والطلبات الواردة.",
    },
    joinAction: {
      en: "Create your store account",
      ar: "أنشئ حساب متجرك",
    },
    destination: { en: "Store dashboard", ar: "لوحة المتجر" },
    capabilities: [
      {
        title: { en: "Incoming orders", ar: "الطلبات الواردة" },
        body: {
          en: "See and respond to orders placed with your super market.",
          ar: "اطّلع على طلبات بقالتك وردّ عليها.",
        },
      },
      {
        title: { en: "Catalog and stock", ar: "المنتجات والمخزون" },
        body: {
          en: "Update products, prices, and stock from your dashboard. Shop keepers can add 1000's of products from the Ajeeb master product list in one click.",
          ar: "حدّث المنتجات والأسعار والمخزون من لوحتك. يمكن لأصحاب المتاجر إضافة آلاف المنتجات من قائمة منتجات عجيب الرئيسية بنقرة واحدة.",
        },
      },
      {
        title: { en: "After sign-in you open the store", ar: "بعد تسجيل الدخول تدخل المتجر" },
        body: {
          en: "You continue to the merchant dashboard or onboarding.",
          ar: "تتابع إلى لوحة التاجر أو إكمال التسجيل.",
        },
      },
    ],
  },
  driver: {
    label: {
      en: "Driver",
      ar: "سائق",
    },
    panelTitle: { en: "Deliver for Ajeeb", ar: "وصّل مع عجيب" },
    panelBody: {
      en: "Accept deliveries and update order status on the go.",
      ar: "اقبل التوصيلات وحدّث حالة الطلب أثناء التنقل.",
    },
    context: {
      en: "Deliver orders around your area.",
      ar: "وصّل الطلبات في منطقتك.",
    },
    joinAction: {
      en: "Become a delivery partner",
      ar: "انضم كشريك توصيل",
    },
    destination: { en: "Deliveries", ar: "التوصيل" },
    capabilities: [
      {
        title: { en: "Accept deliveries", ar: "قبول التوصيلات" },
        body: {
          en: "Take assigned deliveries in your area.",
          ar: "استلم التوصيلات المعيّنة في منطقتك.",
        },
      },
      {
        title: { en: "Update order status", ar: "تحديث حالة الطلب" },
        body: {
          en: "Mark pickup, arrival, and delivery as you go.",
          ar: "حدّث الاستلام والوصول والتسليم أثناء الطريق.",
        },
      },
      {
        title: {
          en: "After sign-in you open deliveries",
          ar: "بعد تسجيل الدخول تدخل التوصيل",
        },
        body: {
          en: "You continue to the driver workspace.",
          ar: "تتابع إلى مساحة عمل السائق.",
        },
      },
    ],
  },
};

export function authRoleSegmentLabel(role: AuthRoleTab, ar: boolean): string {
  const copy = ROLE_SEGMENT[role].label;
  return ar ? copy.ar : copy.en;
}

export function authRoleQuestion(ar: boolean, checkout?: boolean): string {
  if (checkout) {
    return ar ? "تابع كمتسوق" : "Continue as a shopper";
  }
  return ar ? "كيف تستخدم عجيب؟" : "How are you using Ajeeb?";
}

export function authBrandPanelCopy(
  role: AuthRoleTab,
  ar: boolean,
  checkout = false
) {
  const copy = ROLE_SEGMENT[role];
  const checkoutDestination = ar ? "إتمام الطلب" : "Checkout";
  return {
    title: ar ? copy.panelTitle.ar : copy.panelTitle.en,
    body: ar ? copy.panelBody.ar : copy.panelBody.en,
    destination:
      checkout && role === "customer"
        ? checkoutDestination
        : ar
          ? copy.destination.ar
          : copy.destination.en,
    capabilities: copy.capabilities.map((item) => ({
      title: ar ? item.title.ar : item.title.en,
      body: ar ? item.body.ar : item.body.en,
    })),
  };
}

export function authLoginHeadline(
  _role: AuthRoleTab,
  ar: boolean,
  returnTo?: string
): string {
  if (returnTo?.includes("/checkout")) {
    return ar ? "أكمل طلبك" : "Complete your order";
  }
  return ar ? "مرحباً بعودتك" : "Welcome back";
}

export function authLoginSubline(
  role: AuthRoleTab,
  ar: boolean,
  returnTo?: string
): string {
  if (returnTo?.includes("/checkout")) {
    return ar ? "سجّل الدخول لإنهاء الطلب." : "Sign in to finish checkout.";
  }
  const copy = ROLE_SEGMENT[role].context;
  return ar ? copy.ar : copy.en;
}

export function authJoinPrefix(ar: boolean): string {
  return ar ? "جديد على عجيب؟" : "New to Ajeeb?";
}

export function authJoinAction(role: AuthRoleTab, ar: boolean): string {
  const copy = ROLE_SEGMENT[role].joinAction;
  return ar ? copy.ar : copy.en;
}

export function authJoinHref(locale: string, role: AuthRoleTab): string | null {
  if (role === "merchant") return `/${locale}/auth/register/merchant`;
  return null;
}

export function authContinueLabel(ar: boolean, loading: boolean): string {
  if (loading) return ar ? "جاري التحميل…" : "Loading…";
  return ar ? "متابعة" : "Continue";
}

export const AUTH_PLATFORM_TAGLINE: LocaleCopy = {
  en: "One platform",
  ar: "منصة واحدة",
};
