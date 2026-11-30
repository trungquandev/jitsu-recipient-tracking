import styles from './Header.module.css';
import { LanguageMenu } from './LanguageMenu';
import { ThemeToggle } from './ThemeToggle';

export function HeaderActions() {
  return (
    <div className={styles.actions}>
      <LanguageMenu />
      <ThemeToggle />
    </div>
  );
}
