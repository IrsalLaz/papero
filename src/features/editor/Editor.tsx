import { ExportDialog } from '@/features/export/ExportDialog';
import { PageRail } from '@/features/pages/PageRail';
import { ToolBar } from '@/features/tools/ToolBar';
import { ToolPanel } from '@/features/tools/ToolPanel';
import { useToolStore } from '@/features/tools/tool-store';
import { ImportProgress } from '@/features/upload/ImportProgress';
import { PageView } from './PageView';
import { TopBar } from './TopBar';
import { useEditorShortcuts } from './use-editor-shortcuts';

export function Editor() {
  useEditorShortcuts();
  const toolOpen = useToolStore((state) => state.active !== null);

  return (
    <div className="flex h-dvh flex-col">
      <TopBar />
      {/* On phones the page strip sits under everything else, within thumb reach. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        {/* With a tool open on a phone, the page needs the room more than the strip does. */}
        <PageRail className={toolOpen ? 'max-md:hidden' : undefined} />
        {/*
          Phones stack view, tool panel, tool bar. Desktop puts the panel on the right, beside
          the view and the tool bar (PRD wireframe).
        */}
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_auto] [grid-template-areas:'view'_'panel'_'tools'] md:grid-cols-[minmax(0,1fr)_auto] md:grid-rows-[minmax(0,1fr)_auto] md:[grid-template-areas:'view_panel'_'tools_panel']">
          <main className="min-h-0 min-w-0 [grid-area:view]">
            <PageView />
          </main>
          <ToolPanel className="min-h-0 [grid-area:panel]" />
          <div className="[grid-area:tools]">
            <ToolBar />
          </div>
        </div>
      </div>
      <ImportProgress />
      <ExportDialog />
    </div>
  );
}
