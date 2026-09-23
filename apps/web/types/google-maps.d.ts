/** Minimal Google Maps JS API types for location map picker. */
declare namespace google.maps {
  class LatLng {
    constructor(lat: number, lng: number);
    lat(): number;
    lng(): number;
  }

  interface MapMouseEvent {
    latLng: LatLng | null;
  }

  interface MapOptions {
    center: { lat: number; lng: number };
    zoom: number;
    disableDefaultUI?: boolean;
    gestureHandling?: string;
  }

  class Map {
    constructor(el: HTMLElement, opts: MapOptions);
    panTo(latLng: LatLng): void;
    addListener(event: string, handler: (e: MapMouseEvent) => void): void;
  }

  class Marker {
    constructor(opts: { map: Map; position: { lat: number; lng: number }; draggable?: boolean });
    setPosition(latLng: LatLng): void;
    getPosition(): LatLng | null | undefined;
    addListener(event: string, handler: () => void): void;
  }

  interface GeocoderRequest {
    address?: string;
    region?: string;
  }

  interface GeocoderResult {
    geometry: {
      location: LatLng;
    };
  }

  type GeocoderStatus = "OK" | "ZERO_RESULTS" | string;

  class Geocoder {
    geocode(
      request: GeocoderRequest,
      callback: (results: GeocoderResult[] | null, status: GeocoderStatus) => void
    ): void;
  }
}

interface Window {
  google?: {
    maps: typeof google.maps;
  };
}
