import { create } from 'zustand';

export type ToolId = 'crop' | 'perspective' | 'rotate' | 'layout';

interface ToolStore {
  active: ToolId | null;
}

export const useToolStore = create<ToolStore>()(() => ({ active: null }));

/** Opens a tool, or closes it when it is already open. */
export function toggleTool(tool: ToolId): void {
  useToolStore.setState((state) => ({ active: state.active === tool ? null : tool }));
}

export function closeTool(): void {
  useToolStore.setState({ active: null });
}
