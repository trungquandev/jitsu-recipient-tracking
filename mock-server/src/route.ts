import type { LatLng } from '../../src/api/contract.ts';

/** Linear interpolation along a polyline, by distance, for `progress` in [0, 1]. */
export function pointAlongRoute(route: LatLng[], progress: number): LatLng {
  const p = Math.min(1, Math.max(0, progress));
  const segments = route.slice(1).map((to, i) => {
    const from = route[i]!;
    return { from, to, length: Math.hypot(to.lat - from.lat, to.lng - from.lng) };
  });
  const total = segments.reduce((sum, s) => sum + s.length, 0);
  let remaining = p * total;
  for (const s of segments) {
    if (remaining <= s.length) {
      const f = s.length === 0 ? 0 : remaining / s.length;
      return round({
        lat: s.from.lat + (s.to.lat - s.from.lat) * f,
        lng: s.from.lng + (s.to.lng - s.from.lng) * f,
      });
    }
    remaining -= s.length;
  }
  return round(route[route.length - 1]!);
}

function round({ lat, lng }: LatLng): LatLng {
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}
