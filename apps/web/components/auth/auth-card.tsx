import type { ReactNode } from "react";
import { homeCard } from "@/lib/home-layout";

export function AuthCard({ children }: { children: ReactNode }) {
  return <div className={`mt-4 ${homeCard} p-5 sm:p-8`}>{children}</div>;
}
