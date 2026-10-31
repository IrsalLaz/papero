import { Toaster } from '@/components/ui/Toaster';
import { EmptyState } from '@/features/upload/EmptyState';
import { FileDropOverlay } from '@/features/upload/FileDropOverlay';
import { PasswordDialog } from '@/features/upload/PasswordDialog';

export function App() {
  return (
    <>
      <EmptyState />
      <FileDropOverlay />
      <PasswordDialog />
      <Toaster />
    </>
  );
}
