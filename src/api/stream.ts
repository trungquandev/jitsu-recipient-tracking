import type { DriverLocation, StatusUpdate } from '../domain/tracking';
import { parseLocationEvent, parseStatusEvent } from './mappers';

export interface StreamHandlers {
  onOpen(): void;
  onLocation(location: DriverLocation): void;
  onStatus(update: StatusUpdate): void;
  /** The connection failed or was dropped. It will not reconnect by itself. */
  onDisconnect(): void;
}

export interface StreamConnection {
  close(): void;
}

export type StreamOpener = (url: string, handlers: StreamHandlers) => StreamConnection;

/**
 * EventSource transport. Native auto-reconnect is disabled (we close on the first error):
 * the contract has no event ids / Last-Event-ID, so a silent native reconnect would skip
 * whatever happened while disconnected. Reconnection, backoff and resync are owned by
 * TrackingStreamSync instead.
 */
export const openEventSource: StreamOpener = (url, handlers) => {
  const source = new EventSource(url);
  let closed = false;

  const parse = (event: MessageEvent<string>): unknown => {
    try {
      return JSON.parse(event.data);
    } catch {
      return null;
    }
  };

  source.onopen = () => {
    if (!closed) handlers.onOpen();
  };
  source.addEventListener('location', (event) => {
    const location = parseLocationEvent(parse(event as MessageEvent<string>));
    if (!closed && location) handlers.onLocation(location);
  });
  source.addEventListener('status', (event) => {
    const update = parseStatusEvent(parse(event as MessageEvent<string>));
    if (!closed && update) handlers.onStatus(update);
  });
  source.onerror = () => {
    if (closed) return;
    closed = true;
    source.close();
    handlers.onDisconnect();
  };

  return {
    close() {
      closed = true;
      source.close();
    },
  };
};
