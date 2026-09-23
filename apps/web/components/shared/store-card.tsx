import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatSar } from "@/lib/utils";

export function StoreCard({
  locale,
  id,
  name,
  city,
  distanceKm,
  radiusKm,
  deliveryFee,
}: {
  locale: string;
  id: string;
  name: string;
  city?: string;
  distanceKm?: number;
  radiusKm?: number;
  deliveryFee?: number;
}) {
  return (
    <Link href={`/${locale}/stores/${id}`}>
      <Card className="transition-shadow hover:shadow-lg">
        <CardContent className="space-y-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-ink">{name}</h3>
            {distanceKm != null && (
              <Badge variant="muted">{distanceKm.toFixed(1)} km</Badge>
            )}
          </div>
          {city && <p className="text-sm text-ink-muted">{city}</p>}
          <div className="flex flex-wrap gap-2 text-xs text-ink-muted">
            {radiusKm != null && <span>Radius {radiusKm} km</span>}
            {deliveryFee != null && (
              <span>Delivery {formatSar(deliveryFee, locale === "ar" ? "ar-SA" : "en-SA")}</span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
