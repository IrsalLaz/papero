import { LockKeyhole } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { usePasswordPrompt } from './password-prompt';

export function PasswordDialog() {
  const { t } = useTranslation();
  const request = usePasswordPrompt((state) => state.request);
  const answer = usePasswordPrompt((state) => state.answer);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (request && !dialog.open) {
      setPassword('');
      // The native modal traps focus and moves it to the password field.
      dialog.showModal();
    } else if (!request && dialog.open) {
      dialog.close();
    }
  }, [request]);

  const incorrect = request?.reason === 'incorrect';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="password-title"
      onCancel={(event) => {
        event.preventDefault();
        answer(null);
      }}
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-6 text-foreground shadow-xl backdrop:bg-black/40"
    >
      {request && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            answer(password);
          }}
        >
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <LockKeyhole aria-hidden className="size-5" />
            </span>
            <div>
              <h2 id="password-title" className="font-semibold text-lg">
                {t('password.title')}
              </h2>
              <p className="mt-1 text-muted-foreground text-sm">
                {t('password.description', { fileName: request.fileName })}
              </p>
            </div>
          </div>

          <label htmlFor="pdf-password" className="mt-5 block font-medium text-sm">
            {t('password.label')}
          </label>
          <input
            id="pdf-password"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            aria-invalid={incorrect}
            aria-describedby={incorrect ? 'password-error' : undefined}
            className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3 aria-invalid:border-danger"
          />
          {incorrect && (
            <p id="password-error" className="mt-1.5 text-danger text-sm">
              {t('password.incorrect')}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-2">
            <Button onClick={() => answer(null)}>{t('common.cancel')}</Button>
            <Button type="submit" variant="primary" disabled={password === ''}>
              {t('password.submit')}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
