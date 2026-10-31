import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { currentLanguage, setLanguage } from '@/i18n';

export function LanguageToggle() {
  const { t } = useTranslation();
  const next = currentLanguage() === 'id' ? 'en' : 'id';

  return (
    <Button
      variant="ghost"
      onClick={() => setLanguage(next)}
      aria-label={t('app.language.switchTo')}
      title={t('app.language.switchTo')}
    >
      <Languages aria-hidden />
      {next.toUpperCase()}
    </Button>
  );
}
