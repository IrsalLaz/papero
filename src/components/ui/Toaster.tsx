import { CircleAlert, Info, TriangleAlert, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { type ToastTone, useToastStore } from './toast-store';

const toneStyles: Record<ToastTone, string> = {
  info: 'border-border bg-surface',
  warning: 'border-warning/40 bg-warning-soft',
  error: 'border-danger/40 bg-danger-soft',
};

const toneIcons: Record<ToastTone, typeof Info> = {
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
};

export function Toaster() {
  const { t } = useTranslation();
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <section
      aria-live="polite"
      aria-label={t('common.notifications')}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
    >
      {toasts.map((toast) => {
        const Icon = toneIcons[toast.tone];
        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border p-3 text-sm shadow-lg',
              toneStyles[toast.tone],
            )}
          >
            <Icon
              aria-hidden
              className={cn(
                'mt-0.5 size-4 shrink-0',
                toast.tone === 'error' && 'text-danger',
                toast.tone === 'warning' && 'text-warning',
                toast.tone === 'info' && 'text-accent',
              )}
            />
            <p className="flex-1">{toast.message}</p>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="-my-1 rounded-md px-2 py-1 font-medium text-accent hover:bg-accent-soft"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label={t('common.close')}
              className="-m-1 rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        );
      })}
    </section>
  );
}
