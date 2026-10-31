import { create } from 'zustand';
import { createId } from '@/lib/id';

export type ToastTone = 'info' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  tone: ToastTone;
  message: string;
  action?: ToastAction;
}

interface ToastStore {
  toasts: Toast[];
  show: (tone: ToastTone, message: string, action?: ToastAction) => void;
  dismiss: (id: string) => void;
}

const DURATION_MS: Record<ToastTone, number> = { info: 5000, warning: 8000, error: 10000 };
const MAX_VISIBLE = 4;

export const useToastStore = create<ToastStore>()((set, get) => ({
  toasts: [],

  show(tone, message, action) {
    const id = createId();
    set((state) => ({
      toasts: [...state.toasts, { id, tone, message, action }].slice(-MAX_VISIBLE),
    }));
    setTimeout(() => get().dismiss(id), DURATION_MS[tone]);
  },

  dismiss(id) {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));

export function showToast(tone: ToastTone, message: string, action?: ToastAction): void {
  useToastStore.getState().show(tone, message, action);
}
