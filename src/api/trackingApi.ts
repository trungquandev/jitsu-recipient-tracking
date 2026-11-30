import type { PrivateDetails, Preferences, Tracking } from '../domain/tracking';
import type { RescheduleRequestDto, TrackingDto, VerifyResponseDto } from './contract';
import { createHttpClient, type HttpClientConfig } from './http';
import { toPreferencesPatch, toPrivateDetails, toPublicTracking } from './mappers';
import {
  openEventSource,
  type StreamConnection,
  type StreamHandlers,
  type StreamOpener,
} from './stream';

export interface Verification {
  token: string;
  /** Epoch ms. */
  expiresAt: number;
}

/** Response to an authenticated change: public part for everyone, private part for the recipient. */
export interface ProtectedResult {
  tracking: Tracking;
  privateDetails: PrivateDetails;
}

/**
 * Everything the app can ask of the backend. Components and hooks depend on this interface,
 * never on fetch/EventSource, so tests (and the widget) can swap the implementation and the
 * mock vs real backend is purely a base URL.
 */
export interface TrackingApi {
  getTracking(code: string, options?: { signal?: AbortSignal }): Promise<Tracking>;
  getPrivateDetails(
    code: string,
    token: string,
    options?: { signal?: AbortSignal },
  ): Promise<PrivateDetails>;
  verify(code: string, postalCode: string): Promise<Verification>;
  updatePreferences(
    code: string,
    token: string,
    patch: Partial<Preferences>,
  ): Promise<ProtectedResult>;
  reschedule(code: string, token: string, date: string): Promise<ProtectedResult>;
  openStream(code: string, handlers: StreamHandlers): StreamConnection;
}

const path = (code: string, suffix = '') => `/tracking/${encodeURIComponent(code)}${suffix}`;

export function createTrackingApi(
  config: HttpClientConfig & { openStream?: StreamOpener },
): TrackingApi {
  const http = createHttpClient(config);
  const openStream = config.openStream ?? openEventSource;
  const split = (dto: TrackingDto): ProtectedResult => ({
    tracking: toPublicTracking(dto),
    privateDetails: toPrivateDetails(dto),
  });

  return {
    async getTracking(code, options) {
      return toPublicTracking(await http.request<TrackingDto>(path(code), options));
    },

    async getPrivateDetails(code, token, options) {
      // Same resource, authenticated. A backend that follows the README recommendation would
      // only include proof_of_delivery / preferences when a valid token is presented.
      const dto = await http.request<TrackingDto>(path(code), { ...options, token });
      return toPrivateDetails(dto);
    },

    async verify(code, postalCode) {
      const dto = await http.request<VerifyResponseDto>(path(code, '/verify'), {
        method: 'POST',
        body: { postal_code: postalCode },
      });
      return { token: dto.token, expiresAt: Date.parse(dto.expires_at) };
    },

    async updatePreferences(code, token, patch) {
      const dto = await http.request<TrackingDto>(path(code, '/preferences'), {
        method: 'PATCH',
        token,
        body: toPreferencesPatch(patch),
      });
      return split(dto);
    },

    async reschedule(code, token, date) {
      const body: RescheduleRequestDto = { date };
      const dto = await http.request<TrackingDto>(path(code, '/reschedule'), {
        method: 'POST',
        token,
        body,
      });
      return split(dto);
    },

    openStream(code, handlers) {
      return openStream(http.url(path(code, '/stream')), handlers);
    },
  };
}
