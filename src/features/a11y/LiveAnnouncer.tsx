import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Announce = (message: string, politeness?: 'polite' | 'assertive') => void;

const AnnouncerContext = createContext<Announce>(() => {});

/**
 * Two always-present live regions (they must exist before their content changes for screen
 * readers to pick the change up). Only meaningful moments are announced, never each driver
 * position update, which would flood a screen reader every few seconds.
 */
export function LiveAnnouncerProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState({ polite: '', assertive: '' });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback<Announce>((message, politeness = 'polite') => {
    // Clear first so the same sentence twice in a row is announced again.
    setMessages((m) => ({ ...m, [politeness]: '' }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessages((m) => ({ ...m, [politeness]: message })), 100);
  }, []);

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {messages.polite}
      </div>
      <div className="visually-hidden" aria-live="assertive" aria-atomic="true">
        {messages.assertive}
      </div>
    </AnnouncerContext.Provider>
  );
}

export function useAnnounce(): Announce {
  return useContext(AnnouncerContext);
}
