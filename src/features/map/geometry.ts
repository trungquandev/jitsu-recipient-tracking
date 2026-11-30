/**
 * Map maths, kept free of Leaflet so it can be unit tested.
 *
 * Why not `fitBounds([destination, driver])`: it centres the map on the *midpoint* of the two
 * points, but the brief requires the delivery pin to stay at the centre. With the centre fixed,
 * the driver is visible iff its pixel offset from the centre fits in half the map's width and
 * height, so we solve for the largest zoom where that holds.
 */
import type { LatLng } from '../../domain/tracking';

const TILE_SIZE = 256;

/** Web Mercator projection to [0, 1] world coordinates. */
function project({ lat, lng }: LatLng): { x: number; y: number } {
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: (lng + 180) / 360,
    y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI),
  };
}

export interface ZoomInput {
  center: LatLng;
  point: LatLng;
  /** Map size in CSS pixels. */
  width: number;
  height: number;
  /** Space to keep between the point and the map edge (marker size). */
  padding: number;
  minZoom: number;
  maxZoom: number;
}

/** Largest integer zoom, centred on `center`, at which `point` is still inside the map. */
export function zoomToKeepVisible(input: ZoomInput): number {
  const { center, point, width, height, padding, minZoom, maxZoom } = input;
  const c = project(center);
  const p = project(point);
  const dx = Math.abs(p.x - c.x) * TILE_SIZE; // pixels at zoom 0
  const dy = Math.abs(p.y - c.y) * TILE_SIZE;
  const halfWidth = width / 2 - padding;
  const halfHeight = height / 2 - padding;
  if (halfWidth <= 0 || halfHeight <= 0) return minZoom;
  const fitX = dx === 0 ? Infinity : Math.log2(halfWidth / dx);
  const fitY = dy === 0 ? Infinity : Math.log2(halfHeight / dy);
  const zoom = Math.floor(Math.min(fitX, fitY, maxZoom));
  return Math.max(minZoom, Math.min(maxZoom, zoom));
}

/** Great-circle distance in metres (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "0.8 mi" for US English, "1.2 km" / "300 m" elsewhere. */
export function formatDistance(meters: number, locale: string): string {
  const imperial = /-US$/i.test(locale);
  const format = (value: number, unit: string, digits: number) =>
    new Intl.NumberFormat(locale, {
      style: 'unit',
      unit,
      unitDisplay: 'short',
      maximumFractionDigits: digits,
    }).format(value);
  if (imperial) {
    const miles = meters / 1609.344;
    return miles < 0.1
      ? format(Math.round((meters * 3.28084) / 50) * 50, 'foot', 0)
      : format(miles, 'mile', 1);
  }
  return meters < 1000
    ? format(Math.round(meters / 50) * 50, 'meter', 0)
    : format(meters / 1000, 'kilometer', 1);
}
