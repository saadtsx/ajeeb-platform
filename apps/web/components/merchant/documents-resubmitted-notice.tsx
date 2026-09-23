"use client";

import { useSearchParams } from "next/navigation";

export function DocumentsResubmittedNotice({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const params = useSearchParams();
  if (params.get("resubmitted") !== "1") return null;

  return (
    <p className="rounded-xl bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">
      {ar ? "تم إعادة إرسال المستندات." : "Documents resubmitted."}
    </p>
  );
}
