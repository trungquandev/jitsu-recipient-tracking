import { useEffect } from 'react';

const DEFAULT_TITLE = 'Track your package · Jitsu';

/** Sets the tab title and restores the default on unmount, so no tracking details linger. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => () => void (document.title = DEFAULT_TITLE), []);
}
