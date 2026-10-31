import { FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function AppMark() {
  const { t } = useTranslation();
  return (
    <span className="flex items-center gap-2 font-semibold">
      <span className="grid size-7 place-items-center rounded-lg bg-accent text-accent-foreground">
        <FileText aria-hidden className="size-4" />
      </span>
      {t('app.name')}
    </span>
  );
}
