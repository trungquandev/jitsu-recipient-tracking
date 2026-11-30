import { Link } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { PageShell } from './PageShell';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <PageShell>
      <h1>{t('notFound.title')}</h1>
      <Link to="/">{t('notFound.back')}</Link>
    </PageShell>
  );
}
