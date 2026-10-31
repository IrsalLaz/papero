import { describe, expect, it } from 'vitest';
import { abortable, isAbortError } from './abort';

describe('abortable', () => {
  it('passes the result through when nothing aborts', async () => {
    await expect(abortable(Promise.resolve(42), new AbortController().signal)).resolves.toBe(42);
  });

  it('rejects with an AbortError even if the work never finishes', async () => {
    const controller = new AbortController();
    const pending = abortable(new Promise(() => {}), controller.signal);
    controller.abort();
    const error = await pending.catch((reason: unknown) => reason);
    expect(isAbortError(error)).toBe(true);
  });

  it('rejects right away when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(abortable(Promise.resolve(1), controller.signal)).rejects.toSatisfy(isAbortError);
  });
});
