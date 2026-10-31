import { create } from 'zustand';

interface ExportDialogStore {
  open: boolean;
}

export const useExportDialog = create<ExportDialogStore>()(() => ({ open: false }));

export function openExportDialog(): void {
  useExportDialog.setState({ open: true });
}

export function closeExportDialog(): void {
  useExportDialog.setState({ open: false });
}
