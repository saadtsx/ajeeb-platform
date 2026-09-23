export type ParsedCoords = { lat: number; lng: number };

function isValidCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

/** Extract lat/lng from Google Maps URLs, raw coordinates, or coordinate query params. */
export function parseGoogleMapsCoords(input: string): ParsedCoords | null {
  const decoded = decodeURIComponent(input.trim());

  const coordOnly = decoded.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (coordOnly) {
    const lat = Number(coordOnly[1]);
    const lng = Number(coordOnly[2]);
    if (isValidCoord(lat, lng)) return { lat, lng };
  }

  const dataMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (dataMatch) {
    const lat = Number(dataMatch[1]);
    const lng = Number(dataMatch[2]);
    if (isValidCoord(lat, lng)) return { lat, lng };
  }

  const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidCoord(lat, lng)) return { lat, lng };
  }

  for (const pattern of [
    /[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&]ll=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&]query=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  ]) {
    const match = decoded.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (isValidCoord(lat, lng)) return { lat, lng };
    }
  }

  return null;
}

export function looksLikeGoogleMapsUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) {
    return /google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(
      trimmed
    );
  }
  return /^(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(trimmed);
}

export function normalizeGoogleMapsUrl(input: string): string {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
