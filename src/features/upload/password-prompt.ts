import { create } from 'zustand';
import type { PasswordReason } from '@/core/pdf/open-pdf';

interface PasswordRequest {
  fileName: string;
  reason: PasswordReason;
}

interface PasswordPromptStore {
  request: PasswordRequest | null;
  resolve: ((password: string | null) => void) | null;
  ask: (fileName: string, reason: PasswordReason) => Promise<string | null>;
  answer: (password: string | null) => void;
}

/** Bridges the async PDF loader and the password dialog; null means the user cancelled. */
export const usePasswordPrompt = create<PasswordPromptStore>()((set, get) => ({
  request: null,
  resolve: null,

  ask(fileName, reason) {
    return new Promise((resolve) => set({ request: { fileName, reason }, resolve }));
  },

  answer(password) {
    const { resolve } = get();
    set({ request: null, resolve: null });
    resolve?.(password);
  },
}));
