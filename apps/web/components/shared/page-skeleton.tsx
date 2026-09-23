import { getTranslations } from "next-intl/server";
import { Card, CardContent } from "@/components/ui/card";

export async function PageSkeleton({ title }: { title: string }) {
  const t = await getTranslations("common");

  return (
    <Card>
      <CardContent className="space-y-2 p-6">
        <h2 className="text-xl font-bold text-ink">{title}</h2>
        <p className="text-sm text-ink-muted">{t("foundation")}</p>
      </CardContent>
    </Card>
  );
}
