import { describe, expect, it } from 'vitest';
import { parseTrackingCode } from './trackingCode';

describe('parseTrackingCode', () => {
  it.each([
    ['JT-1004', 'JT-1004'],
    ['jt-1004', 'JT-1004'],
    ['  Jt-42 ', 'JT-42'],
  ])('accepts %j as %s', (input, code) => {
    expect(parseTrackingCode(input)).toEqual({ ok: true, code });
  });

  it.each(['JT1004', 'JT-', 'JT-10a4', 'XX-1004', 'JT-1004-1', 'JT - 1004', '1004'])(
    'rejects %j',
    (input) => {
      expect(parseTrackingCode(input)).toEqual({ ok: false, reason: 'INVALID_FORMAT' });
    },
  );

  it('distinguishes empty input', () => {
    expect(parseTrackingCode('   ')).toEqual({ ok: false, reason: 'EMPTY' });
  });
});
