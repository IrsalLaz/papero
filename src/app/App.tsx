import { Toaster } from '@/components/ui/Toaster';
import { useDocumentStore } from '@/core/document/store';
import { Editor } from '@/features/editor/Editor';
import { EmptyState } from '@/features/upload/EmptyState';
import { FileDropOverlay } from '@/features/upload/FileDropOverlay';
import { PasswordDialog } from '@/features/upload/PasswordDialog';

export function App() {
  const hasPages = useDocumentStore((state) => state.doc.pages.length > 0);

  return (
    <>
      {hasPages ? <Editor /> : <EmptyState />}
      <FileDropOverlay />
      <PasswordDialog />
      <Toaster />
    </>
  );
}
