export interface ReverseGeocodeResult {
  city: string;
  country: string;
}

let lastCall = 0;
let lastLat: number | null = null;
let lastLng: number | null = null;
let pending: Promise<ReverseGeocodeResult> | null = null;

const MIN_INTERVAL_MS = 30_000;
const MIN_DISTANCE_KM = 10;

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
  if (pending) return pending;

  const now = Temporal.Now.instant().epochMilliseconds;
  const elapsed = now - lastCall;
  const moved = lastLat != null && lastLng != null && distanceKm(lastLat, lastLng, lat, lng) > MIN_DISTANCE_KM;
  const wait = elapsed < MIN_INTERVAL_MS && !moved ? MIN_INTERVAL_MS - elapsed : 0;

  pending = (wait ? new Promise((r) => setTimeout(r, wait)) : Promise.resolve())
    .then(() => fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
      { headers: { 'User-Agent': 'Qatra/1.0' } },
    ))
    .then((res) => res.json())
    .then((data) => {
      const addr = data?.address ?? {};
      return {
        city: addr.city ?? addr.town ?? addr.village ?? addr.municipality ?? '',
        country: addr.country ?? '',
      };
    })
    .finally(() => {
      pending = null;
      lastCall = Temporal.Now.instant().epochMilliseconds;
      lastLat = lat;
      lastLng = lng;
    });

  return pending;
}
