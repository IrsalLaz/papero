import { ExportDialog } from '@/features/export/ExportDialog';
import { PageRail } from '@/features/pages/PageRail';
import { PageView } from './PageView';
import { TopBar } from './TopBar';
import { useEditorShortcuts } from './use-editor-shortcuts';

export function Editor() {
  useEditorShortcuts();

  return (
    <div className="flex h-dvh flex-col">
      <TopBar />
      {/* On phones the page strip sits under the canvas, within thumb reach. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <PageRail />
        <main className="min-h-0 min-w-0 flex-1">
          <PageView />
        </main>
      </div>
      <ExportDialog />
    </div>
  );
}
