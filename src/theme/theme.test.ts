import { describe, expect, it } from 'vitest';
import { resolveTheme, toggleTheme, type Theme, type ThemeEnvironment } from './theme';

function env(systemDark: boolean, stored: Theme | null = null) {
  let value: string | null = stored;
  const e: ThemeEnvironment & { stored: () => string | null; setSystem: (d: boolean) => void } = {
    getStored: () => value,
    setStored: (v) => {
      value = v;
    },
    systemPrefersDark: () => systemDark,
    stored: () => value,
    setSystem: (d) => {
      systemDark = d;
    },
  };
  return e;
}

describe('theme', () => {
  it('follows the system by default', () => {
    expect(resolveTheme(env(true))).toBe('dark');
    expect(resolveTheme(env(false))).toBe('light');
  });

  it('stores an explicit choice that differs from the system', () => {
    const e = env(false);
    expect(toggleTheme(e)).toBe('dark');
    expect(e.stored()).toBe('dark');
    e.setSystem(false);
    expect(resolveTheme(e)).toBe('dark');
  });

  it('toggling back to the system theme goes back to following the system', () => {
    const e = env(false, 'dark');
    expect(toggleTheme(e)).toBe('light');
    expect(e.stored()).toBeNull();
    e.setSystem(true); // OS switches to dark later
    expect(resolveTheme(e)).toBe('dark');
  });

  it('ignores garbage in storage', () => {
    const e = env(true);
    e.setStored('purple' as Theme);
    expect(resolveTheme(e)).toBe('dark');
  });
});
