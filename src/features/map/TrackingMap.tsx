import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { LatLng } from '../../domain/tracking';
import { zoomToKeepVisible } from './geometry';
import styles from './Map.module.css';

const DEFAULT_ZOOM = 15;
const MIN_ZOOM = 9;
const MAX_ZOOM = 17;
const MARKER_PADDING = 28;

const destinationIcon = L.divIcon({
  className: 'jitsu-pin',
  html: `<svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true"><path fill="currentColor" d="M18 0C8 0 0 8 0 18c0 13 18 26 18 26s18-13 18-26C36 8 28 0 18 0z"/><path fill="#fff" d="M10 19l8-7 8 7v9h-5v-6h-6v6h-5z"/></svg>`,
  iconSize: [36, 44],
  iconAnchor: [18, 44],
});

const driverIcon = (initial: string) =>
  L.divIcon({
    className: 'jitsu-driver',
    html:
      initial
        .replace(/[^\p{L}\p{N}]/gu, '')
        .slice(0, 1)
        .toUpperCase() || '•',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });

const reducedMotion = () =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * A *fixed* map: the user cannot drag, pan or zoom it by any means, and the destination pin is
 * always at the centre. The app alone changes the zoom so the driver stays in view. Hidden from
 * assistive tech; MapSection provides the text alternative.
 */
export default function TrackingMap({
  destination,
  driver,
  driverName,
}: {
  destination: LatLng;
  driver: LatLng | null;
  driverName: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const { lat, lng } = destination;

  // Create the map once per destination.
  useEffect(() => {
    const animate = !reducedMotion();
    const map = L.map(containerRef.current!, {
      center: [lat, lng],
      zoom: DEFAULT_ZOOM,
      // Every user interaction that could move or zoom the map is disabled.
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false,
      scrollWheelZoom: false,
      boxZoom: false,
      keyboard: false,
      zoomControl: false,
      // Attribution is rendered outside the map, where its link can be reached by keyboard.
      attributionControl: false,
      inertia: false,
      zoomAnimation: animate,
      markerZoomAnimation: animate,
      fadeAnimation: animate,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    L.marker([lat, lng], { icon: destinationIcon, keyboard: false, interactive: false }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      driverMarkerRef.current = null;
    };
  }, [lat, lng]);

  // Driver marker: added when the position becomes known, moved on every update.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!driver) {
      driverMarkerRef.current?.remove();
      driverMarkerRef.current = null;
      return;
    }
    if (driverMarkerRef.current) {
      driverMarkerRef.current.setLatLng([driver.lat, driver.lng]);
    } else {
      driverMarkerRef.current = L.marker([driver.lat, driver.lng], {
        icon: driverIcon(driverName),
        keyboard: false,
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(map);
    }
  }, [driver, driverName]);

  // Keep the destination centred, and pick the zoom that keeps the driver visible. Runs on
  // every driver move and whenever the container is resized (window resize, rotation, layout).
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) return;

    const recenter = () => {
      map.invalidateSize({ pan: false, animate: false });
      const size = map.getSize();
      const zoom = driver
        ? zoomToKeepVisible({
            center: { lat, lng },
            point: driver,
            width: size.x,
            height: size.y,
            padding: MARKER_PADDING,
            minZoom: MIN_ZOOM,
            maxZoom: MAX_ZOOM,
          })
        : DEFAULT_ZOOM;
      map.setView([lat, lng], zoom, { animate: zoom !== map.getZoom() && !reducedMotion() });
    };

    recenter();
    const observer = new ResizeObserver(recenter);
    observer.observe(container);
    return () => observer.disconnect();
  }, [lat, lng, driver]);

  return <div ref={containerRef} className={styles.map} aria-hidden="true" />;
}
