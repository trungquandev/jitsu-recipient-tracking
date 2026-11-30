import { MAX_INSTRUCTIONS_LENGTH } from '../../domain/policy';

/**
 * Length as the API counts it: Unicode code points of the trimmed text, so "📦" is 1, not 2
 * (String.length would count UTF-16 units and block recipients early).
 */
export function instructionsLength(value: string): number {
  return [...value.trim()].length;
}

export function instructionsRemaining(value: string): number {
  return MAX_INSTRUCTIONS_LENGTH - instructionsLength(value);
}
