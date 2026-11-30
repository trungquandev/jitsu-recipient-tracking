import { SAFE_PLACES } from '../../src/api/contract.ts';
import type { PreferencesPatchDto, TrackingDto } from '../../src/api/contract.ts';

/**
 * Server-side enforcement of the business rules.
 *
 * Intentionally written independently from the client's policy module (src/domain/policy.ts):
 * in production these live in a different codebase, and the client must cope when the two
 * disagree (e.g. the status changed after the page loaded).
 */

export const MAX_INSTRUCTIONS_LENGTH = 250;
export const MAX_RESCHEDULES = 2;

export function canEditPreferences(t: TrackingDto): boolean {
  return t.status === 'LABEL_CREATED' || t.status === 'AT_WAREHOUSE';
}

export function canReschedule(t: TrackingDto): boolean {
  return (
    (t.status === 'LABEL_CREATED' ||
      t.status === 'AT_WAREHOUSE' ||
      t.status === 'FAILED_ATTEMPT') &&
    t.reschedule_count < MAX_RESCHEDULES
  );
}

export type FieldErrors = Record<string, string>;

/** Returns the sanitized patch, or field errors for a 422. */
export function validatePreferencesPatch(
  body: unknown,
): { ok: true; patch: PreferencesPatchDto } | { ok: false; fields: FieldErrors } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, fields: { body: 'INVALID_BODY' } };
  }
  const input = body as Record<string, unknown>;
  const fields: FieldErrors = {};
  const patch: PreferencesPatchDto = {};

  if ('instructions' in input) {
    if (typeof input.instructions !== 'string') fields.instructions = 'INVALID_TYPE';
    // Counted in Unicode code points, like the client counter, so emoji count as one.
    else if ([...input.instructions.trim()].length > MAX_INSTRUCTIONS_LENGTH)
      fields.instructions = 'TOO_LONG';
    else patch.instructions = input.instructions.trim();
  }
  if ('safe_place' in input) {
    if (!SAFE_PLACES.includes(input.safe_place as never)) fields.safe_place = 'INVALID_OPTION';
    else patch.safe_place = input.safe_place as PreferencesPatchDto['safe_place'];
  }
  if ('leave_with_neighbor' in input) {
    if (typeof input.leave_with_neighbor !== 'boolean') fields.leave_with_neighbor = 'INVALID_TYPE';
    else patch.leave_with_neighbor = input.leave_with_neighbor;
  }
  if (Object.keys(fields).length === 0 && Object.keys(patch).length === 0) {
    fields.body = 'EMPTY_PATCH';
  }
  return Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true, patch };
}

export function validateRescheduleBody(
  body: unknown,
  t: TrackingDto,
): { ok: true; date: string } | { ok: false; fields: FieldErrors } {
  const date = (body as { date?: unknown } | null)?.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, fields: { date: 'INVALID_DATE' } };
  }
  if (!t.available_dates.includes(date)) {
    return { ok: false, fields: { date: 'DATE_NOT_AVAILABLE' } };
  }
  return { ok: true, date };
}

export function normalizePostalCode(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : '';
}
