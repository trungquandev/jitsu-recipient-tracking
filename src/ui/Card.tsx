import { useId, type ReactNode } from 'react';
import styles from './ui.module.css';

/** A titled page section, labelled by its heading for screen reader landmarks. */
export function Card({
  title,
  children,
  className,
  headingLevel = 2,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <section
      className={[styles.card, className].filter(Boolean).join(' ')}
      aria-labelledby={title ? id : undefined}
    >
      {title && (
        <Heading id={id} className={styles.cardTitle}>
          {title}
        </Heading>
      )}
      {children}
    </section>
  );
}
