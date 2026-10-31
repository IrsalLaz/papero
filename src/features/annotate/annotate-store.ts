import { create } from 'zustand';
import type { AnnotationFont, TextAnnotation } from '@/core/document/types';

export type AnnotateMode = 'select' | 'text' | 'pen' | 'highlighter' | 'whiteout';

export type ColorName = 'black' | 'blue' | 'red' | 'green' | 'yellow' | 'pink';

export interface NamedColor {
  value: string;
  name: ColorName;
}

export const INK_COLORS: readonly NamedColor[] = [
  { value: '#111827', name: 'black' },
  { value: '#1d4ed8', name: 'blue' },
  { value: '#b91c1c', name: 'red' },
  { value: '#15803d', name: 'green' },
];
export const HIGHLIGHT_COLORS: readonly NamedColor[] = [
  { value: '#fde047', name: 'yellow' },
  { value: '#86efac', name: 'green' },
  { value: '#f9a8d4', name: 'pink' },
  { value: '#93c5fd', name: 'blue' },
];

interface AnnotateStore {
  mode: AnnotateMode;
  selectedId: string | null;
  /** The text annotation whose words are being typed, if any. */
  editingId: string | null;
  inkColor: string;
  highlightColor: string;
  /** Stroke widths as shares of the page width. */
  penWidth: number;
  highlightWidth: number;
  font: AnnotationFont;
  fontSize: number;
  align: TextAnnotation['align'];
}

export const useAnnotateStore = create<AnnotateStore>()(() => ({
  mode: 'select',
  selectedId: null,
  editingId: null,
  inkColor: '#111827',
  highlightColor: '#fde047',
  penWidth: 0.004,
  highlightWidth: 0.02,
  font: 'sans',
  fontSize: 0.025,
  align: 'left',
}));

export function setAnnotateMode(mode: AnnotateMode): void {
  useAnnotateStore.setState({ mode, selectedId: null, editingId: null });
}

export function selectAnnotation(id: string | null): void {
  useAnnotateStore.setState((state) => ({
    selectedId: id,
    editingId: state.editingId === id ? state.editingId : null,
  }));
}
