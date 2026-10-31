import { useTranslation } from 'react-i18next';

export function App() {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-dvh place-items-center">
      <h1 className="font-semibold text-2xl">{t('app.name')}</h1>
    </main>
  );
}
