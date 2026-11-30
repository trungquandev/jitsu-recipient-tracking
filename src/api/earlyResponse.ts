/**
 * Hand-over of requests started before the app booted (inline script in index.html).
 * Each early response can be taken once; later requests go to the network as usual.
 */
export interface EarlyResponse {
  response: Promise<Response>;
  controller: AbortController;
}

declare global {
  interface Window {
    __jitsuEarlyResponses?: Record<string, EarlyResponse | undefined>;
  }
}

export function takeEarlyResponse(url: string): EarlyResponse | undefined {
  const registry = typeof window === 'undefined' ? undefined : window.__jitsuEarlyResponses;
  const early = registry?.[url];
  if (early && registry) delete registry[url];
  return early;
}
