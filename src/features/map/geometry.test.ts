import { describe, expect, it } from 'vitest';
import { distanceMeters, formatDistance, zoomToKeepVisible } from './geometry';

const sf = { lat: 37.7605, lng: -122.4009 };
const base = { center: sf, width: 360, height: 240, padding: 24, minZoom: 3, maxZoom: 17 };

/** Pixel offset of `point` from the centre at `zoom`, to check the result independently. */
function offsetPx(point: { lat: number; lng: number }, zoom: number) {
  const proj = (p: { lat: number; lng: number }) => {
    const sin = Math.sin((p.lat * Math.PI) / 180);
    return {
      x: ((p.lng + 180) / 360) * 256 * 2 ** zoom,
      y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 256 * 2 ** zoom,
    };
  };
  const a = proj(sf);
  const b = proj(point);
  return { x: Math.abs(b.x - a.x), y: Math.abs(b.y - a.y) };
}

describe('zoomToKeepVisible', () => {
  it.each([
    { lat: 37.7605, lng: -122.39 }, // east, close
    { lat: 37.774, lng: -122.3849 }, // north-east, ~2 km
    { lat: 37.7, lng: -122.5 }, // far south-west
  ])('keeps %o inside the map while centred on the destination', (point) => {
    const zoom = zoomToKeepVisible({ ...base, point });
    const fits = (z: number) => {
      const o = offsetPx(point, z);
      return o.x <= base.width / 2 - base.padding && o.y <= base.height / 2 - base.padding;
    };
    expect(fits(zoom)).toBe(true);
    // …and it is the tightest such zoom (one more level would push the driver out)
    if (zoom < base.maxZoom) expect(fits(zoom + 1)).toBe(false);
  });

  it('zooms out further on a narrow (portrait) map', () => {
    const point = { lat: 37.7605, lng: -122.37 }; // due east
    expect(zoomToKeepVisible({ ...base, point, width: 200 })).toBeLessThan(
      zoomToKeepVisible({ ...base, point, width: 800 }),
    );
  });

  it('caps the zoom when the driver is at the door', () => {
    expect(zoomToKeepVisible({ ...base, point: sf })).toBe(17);
  });

  it('never goes below the minimum zoom', () => {
    expect(zoomToKeepVisible({ ...base, point: { lat: 51.5, lng: -0.12 }, minZoom: 8 })).toBe(8);
  });
});

describe('distance', () => {
  it('measures roughly right', () => {
    expect(distanceMeters(sf, { lat: 37.7695, lng: -122.4009 })).toBeCloseTo(1000, -1);
  });

  it('formats for the locale', () => {
    expect(formatDistance(1609.344, 'en-US')).toBe('1 mi');
    expect(formatDistance(1234, 'vi-VN')).toMatch(/^1,2\skm$/);
    expect(formatDistance(320, 'en-GB')).toBe('300 m');
  });
});
