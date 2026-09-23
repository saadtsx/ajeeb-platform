import type { SessionUser } from "@/lib/auth/get-session";
import { CartBar } from "@/components/customer/cart-bar";
import { BottomNav } from "@/components/shared/bottom-nav";
import { FigmaFooter } from "./footer";
import { FigmaHeader } from "./header";
import { FigmaNav } from "./nav";

export function FigmaShell({
  locale,
  session,
  children,
}: {
  locale: string;
  session: SessionUser | null;
  children: React.ReactNode;
}) {
  return (
    <div className="shell">
      <FigmaHeader locale={locale} session={session} />
      <FigmaNav locale={locale} session={session} />
      <main className="content figma-page">{children}</main>
      <FigmaFooter locale={locale} />
      <CartBar locale={locale} />
      <BottomNav locale={locale} />
    </div>
  );
}
