import { create } from 'zustand';

export type ToolId =
  | 'crop'
  | 'perspective'
  | 'rotate'
  | 'layout'
  | 'filter'
  | 'scan'
  | 'annotate'
  | 'signature';
export type CropAspect = 'free' | 'a4' | 'f4' | 'square';

/** Portrait width ÷ height of each preset; turned for landscape pages. */
export const CROP_ASPECTS: Record<Exclude<CropAspect, 'free'>, number> = {
  a4: 210 / 297,
  f4: 215 / 330,
  square: 1,
};

interface ToolStore {
  active: ToolId | null;
  cropAspect: CropAspect;
}

export const useToolStore = create<ToolStore>()(() => ({ active: null, cropAspect: 'free' }));

/** Opens a tool, or closes it when it is already open. */
export function toggleTool(tool: ToolId): void {
  useToolStore.setState((state) => ({ active: state.active === tool ? null : tool }));
}

export function closeTool(): void {
  useToolStore.setState({ active: null });
}

/** The crop aspect in screen units for a page of the given shape, or null for free cropping. */
export function cropAspectFor(
  aspect: CropAspect,
  frame: { width: number; height: number },
): number | null {
  if (aspect === 'free') return null;
  const portrait = CROP_ASPECTS[aspect];
  return frame.width > frame.height ? 1 / portrait : portrait;
}
