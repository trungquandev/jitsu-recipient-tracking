/**
 * Runtime configuration. The only thing that changes between the mock and the real backend is
 * VITE_API_BASE_URL; nothing else in the app knows which one it is talking to.
 */
function trimTrailingSlash(value: string): string {
  return value.endsWith('/') ? value.slice(0, -1) : value;
}

export const appConfig = {
  apiBaseUrl: trimTrailingSlash(import.meta.env.VITE_API_BASE_URL || '/api'),
  /** Abort requests that hang on a dead mobile connection instead of spinning forever. */
  requestTimeoutMs: 15_000,
  /** How often non-live trackings are re-polled (the stream covers OUT_FOR_DELIVERY). */
  pollIntervalMs: 30_000,
  /** Lists the mock's sample trackings on the start page (set to "false" for production). */
  showDemoCodes: import.meta.env.VITE_SHOW_DEMO_CODES !== 'false',
} as const;
