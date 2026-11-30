import { vi } from 'vitest';
import type { TrackingDto } from '../api/contract';
import { ApiError } from '../api/errors';
import { toPrivateDetails, toPublicTracking } from '../api/mappers';
import type { StreamHandlers } from '../api/stream';
import type { TrackingApi } from '../api/trackingApi';

type Responder = (code: string) => TrackingDto | Promise<TrackingDto>;

/**
 * In-memory TrackingApi for component tests. Goes through the real mappers, so privacy
 * guarantees are exercised exactly as in production.
 */
export function createFakeApi(
  data: Record<string, TrackingDto>,
  options: { postalCodes?: Record<string, string>; getTracking?: Responder } = {},
) {
  const streams: StreamHandlers[] = [];
  const respond: Responder =
    options.getTracking ??
    ((code) => {
      const dto = data[code];
      if (!dto) throw new ApiError('notFound', 404, 'TRACKING_NOT_FOUND');
      return dto;
    });

  const api: TrackingApi = {
    getTracking: vi.fn(async (code: string) => toPublicTracking(await respond(code))),
    getPrivateDetails: vi.fn(async (code: string, token: string) => {
      if (token !== `token-${code}`) throw new ApiError('unauthorized', 401, 'INVALID_TOKEN');
      return toPrivateDetails(data[code]!);
    }),
    verify: vi.fn(async (code: string, postalCode: string) => {
      if (options.postalCodes?.[code] !== postalCode) {
        throw new ApiError('unauthorized', 401, 'INVALID_POSTAL_CODE');
      }
      return { token: `token-${code}`, expiresAt: Date.now() + 15 * 60_000 };
    }),
    updatePreferences: vi.fn(async () => {
      throw new Error('not implemented in fake');
    }),
    reschedule: vi.fn(async () => {
      throw new Error('not implemented in fake');
    }),
    openStream: vi.fn((_code: string, handlers: StreamHandlers) => {
      streams.push(handlers);
      return { close: vi.fn() };
    }),
  };
  return { api, streams };
}
