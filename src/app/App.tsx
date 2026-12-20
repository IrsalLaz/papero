import { useEffect } from 'react';
import { Toaster } from '@/components/ui/Toaster';
import { useLibraryStore } from '@/core/document/library';
import { useDocumentStore } from '@/core/document/store';
import { Editor } from '@/features/editor/Editor';
import { LibraryScreen } from '@/features/library/LibraryScreen';
import { EmptyState } from '@/features/upload/EmptyState';
import { FileDropOverlay } from '@/features/upload/FileDropOverlay';
import { PasswordDialog } from '@/features/upload/PasswordDialog';
import { preloadModules } from './preload-modules';

export function App() {
  const isOpen = useLibraryStore((state) => state.activeId !== null);
  const hasPages = useDocumentStore((state) => state.doc.pages.length > 0);

  useEffect(() => {
    if (hasPages) preloadModules();
  }, [hasPages]);

  return (
    <>
      {!isOpen ? <LibraryScreen /> : hasPages ? <Editor /> : <EmptyState />}
      <FileDropOverlay />
      <PasswordDialog />
      <Toaster />
    </>
  );
}
