import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

/** PRD UX principle 7: the privacy promise is visible where files are chosen. */
export function PrivacyNote({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <details className={cn('group text-sm', className)}>
      <summary className="mx-auto flex w-fit cursor-pointer list-none items-center gap-2 rounded-full bg-surface-muted px-3 py-1.5 text-muted-foreground hover:text-foreground">
        <ShieldCheck aria-hidden className="size-4 text-accent" />
        {t('privacy.badge')}
        <span className="underline underline-offset-2">{t('privacy.how')}</span>
      </summary>
      <p className="mx-auto mt-3 max-w-md text-pretty text-muted-foreground">
        {t('privacy.explanation')}
      </p>
    </details>
  );
}
