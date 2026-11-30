import type { ReactNode } from 'react';
import styles from './ui.module.css';

interface AlertProps {
  tone: 'info' | 'success' | 'warning' | 'error';
  children: ReactNode;
  /**
   * "polite" announces the message when it appears (results of an action), "assertive" for
   * errors the user must act on, "off" for static content.
   */
  live?: 'polite' | 'assertive' | 'off';
  className?: string;
}

export function Alert({ tone, children, live = 'off', className }: AlertProps) {
  const role = live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined;
  return (
    <div role={role} className={[styles.alert, styles[tone], className].filter(Boolean).join(' ')}>
      <span aria-hidden="true">{icons[tone]}</span>
      <div>{children}</div>
    </div>
  );
}

const icons = { info: 'ℹ︎', success: '✓', warning: '!', error: '✕' } as const;
