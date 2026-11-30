import type { ButtonHTMLAttributes } from 'react';
import { Spinner } from './Spinner';
import styles from './ui.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  block?: boolean;
  /** Shows a spinner and blocks double submits while keeping the button focusable. */
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  block = false,
  loading = false,
  className,
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={(event) => {
        // aria-disabled instead of disabled while loading: focus stays on the button.
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={[styles.button, styles[variant], block && styles.block, className]
        .filter(Boolean)
        .join(' ')}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
