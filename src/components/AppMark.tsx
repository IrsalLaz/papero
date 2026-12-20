import { useTranslation } from 'react-i18next';

/** The wordmark with the Papero symbol: a sheet of paper with a folded corner that reads as a P. */
export function AppMark() {
  const { t } = useTranslation();
  return (
    <span className="flex items-center gap-2 font-display font-semibold text-lg tracking-tight">
      {/* The same drawing as public/favicon.svg; reversed in dark mode, where navy would vanish. */}
      <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7">
        <rect width="32" height="32" rx="7.5" className="fill-[#14233f] dark:fill-white" />
        <path
          className="fill-white dark:fill-[#14233f]"
          d="M10 4.5h7l7.5 7.5v3.5a5 5 0 0 1-5 5h-6v5a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-19a2 2 0 0 1 2-2z"
        />
        <path
          className="fill-[#4cd198] dark:fill-[#12855a]"
          d="m17 4.5 7.5 7.5H19a2 2 0 0 1-2-2z"
        />
      </svg>
      {t('app.name')}
    </span>
  );
}
