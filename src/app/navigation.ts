/**
 * Navigation state marking that a tracking page was opened from the start page. The Back link
 * uses it to go back in history (restoring the start page like the browser's Back button);
 * without it, e.g. when the page was opened from an SMS link, Back goes to the start page
 * instead of leaving the app.
 */
export const FROM_LOOKUP = { fromLookup: true } as const;

export function cameFromLookup(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'fromLookup' in state;
}
