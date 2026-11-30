/**
 * Tracking codes are "JT-" followed by digits, case-insensitive. Users type them from an SMS,
 * so surrounding whitespace is forgiven, and the canonical form is upper case.
 */
const TRACKING_CODE = /^JT-\d+$/;

export type TrackingCodeResult =
  { ok: true; code: string } | { ok: false; reason: 'EMPTY' | 'INVALID_FORMAT' };

export function parseTrackingCode(input: string): TrackingCodeResult {
  const candidate = input.trim().toUpperCase();
  if (candidate === '') return { ok: false, reason: 'EMPTY' };
  if (!TRACKING_CODE.test(candidate)) return { ok: false, reason: 'INVALID_FORMAT' };
  return { ok: true, code: candidate };
}

export function isCanonicalTrackingCode(input: string): boolean {
  return TRACKING_CODE.test(input);
}
