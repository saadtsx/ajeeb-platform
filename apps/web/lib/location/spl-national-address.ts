export type SplAddressRecord = {
  Address1?: string;
  Address2?: string;
  City?: string;
  District?: string;
  Street?: string;
  PostCode?: string;
  ObjLatLng?: string;
  Latitude?: string | number;
  Longitude?: string | number;
};

export function normalizeSplShortAddress(raw: string): string {
  return raw.trim().replace(/\s/g, "").toUpperCase();
}

export function isValidSplShortAddress(raw: string): boolean {
  return /^[A-Z]{4}\d{4}$/.test(normalizeSplShortAddress(raw));
}

/** Parse SPL ObjLatLng: "objectId lng lat ..." or use explicit lat/lng fields. */
export function parseSplCoordinates(
  address: SplAddressRecord
): { lat: number; lng: number } | null {
  const latRaw = address.Latitude;
  const lngRaw = address.Longitude;
  if (latRaw != null && lngRaw != null) {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
  }

  const obj = address.ObjLatLng?.trim();
  if (!obj) return null;

  const parts = obj.split(/\s+/);
  if (parts.length >= 3) {
    const lng = Number(parts[1]);
    const lat = Number(parts[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
  }

  return null;
}

export function formatSplAddressLine(address: SplAddressRecord): string {
  const line1 = address.Address1?.trim();
  const line2 = address.Address2?.trim();
  if (line1 && line2) return `${line1}, ${line2}`;
  return line1 || line2 || "";
}

const SPL_HOST = "https://apina.address.gov.sa";

export async function fetchSplShortAddress(
  shortAddress: string,
  apiKey: string,
  language: "A" | "E" = "E"
): Promise<SplAddressRecord | null> {
  const url = new URL(
    `${SPL_HOST}/NationalAddressByShortAddress/NationalAddressByShortAddress`
  );
  url.searchParams.set("shortaddress", shortAddress);
  url.searchParams.set("language", language);
  url.searchParams.set("format", "JSON");
  url.searchParams.set("encode", "utf8");
  url.searchParams.set("api_key", apiKey);

  const response = await fetch(url.toString(), {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) return null;

  const data = (await response.json()) as {
    success?: boolean;
    Addresses?: SplAddressRecord[];
  };

  if (!data.success || !data.Addresses?.length) return null;
  return data.Addresses[0] ?? null;
}

export async function fetchSplFreeTextAddress(
  query: string,
  apiKey: string,
  language: "A" | "E" = "E"
): Promise<SplAddressRecord | null> {
  const url = new URL(
    `${SPL_HOST}/NationalAddress/v3.1/address/address-free-text`
  );
  url.searchParams.set("addressstring", query);
  url.searchParams.set("page", "1");
  url.searchParams.set("language", language);
  url.searchParams.set("format", "JSON");
  url.searchParams.set("encode", "utf8");
  url.searchParams.set("api_key", apiKey);

  const response = await fetch(url.toString(), {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) return null;

  const data = (await response.json()) as {
    success?: boolean;
    Addresses?: SplAddressRecord[];
  };

  if (!data.success || !data.Addresses?.length) return null;
  return data.Addresses[0] ?? null;
}
