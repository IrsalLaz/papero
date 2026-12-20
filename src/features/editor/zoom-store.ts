import { create } from 'zustand';
import { clampZoom } from './zoom';

/** The screen position that should stay put while zooming, e.g. the cursor. */
export interface ZoomFocus {
  clientX: number;
  clientY: number;
}

interface ZoomStore {
  /** 1 fits the page on screen. */
  zoom: number;
  /** Absent when the middle of the view should stay put. */
  focus?: ZoomFocus;
  /** Two fingers are on the page: whatever the first one started drawing or dragging is void. */
  pinching: boolean;
}

export const useZoomStore = create<ZoomStore>()(() => ({ zoom: 1, pinching: false }));

export function setZoom(zoom: number, focus?: ZoomFocus): void {
  useZoomStore.setState({ zoom: clampZoom(zoom), focus });
}
