import type { LatLng } from '../domain/tracking';

/**
 * Tiny external store for the driver's position. It changes every few seconds, so it is kept
 * out of the query cache and out of React context: only the components that subscribe (the
 * map, the distance caption, the "driver nearby" announcement) re-render, not the whole page.
 */
export class DriverPositionStore {
  private position: LatLng | null = null;
  private listeners = new Set<() => void>();

  getSnapshot = (): LatLng | null => this.position;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(position: LatLng | null): void {
    if (position === this.position) return;
    if (
      position &&
      this.position &&
      position.lat === this.position.lat &&
      position.lng === this.position.lng
    ) {
      return;
    }
    this.position = position;
    for (const listener of this.listeners) listener();
  }
}
