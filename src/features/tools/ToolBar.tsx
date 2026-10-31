import {
  Crop,
  type LucideIcon,
  Move,
  PenLine,
  RotateCw,
  Scan,
  ScanLine,
  Signature,
  SlidersHorizontal,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { type ToolId, toggleTool, useToolStore } from './tool-store';

interface ToolButton {
  id: ToolId;
  icon: LucideIcon;
  shortcut: string;
  /** Reachable by shortcut and menus, but not shown in the bar (PRD: at most seven tools). */
  hidden?: boolean;
}

/** PRD UX principle 3: at most seven main tools, each with an icon and a text label. */
export const TOOLS: readonly ToolButton[] = [
  { id: 'crop', icon: Crop, shortcut: 'C' },
  { id: 'perspective', icon: Scan, shortcut: 'P' },
  { id: 'rotate', icon: RotateCw, shortcut: 'R' },
  { id: 'filter', icon: SlidersHorizontal, shortcut: 'F' },
  { id: 'scan', icon: ScanLine, shortcut: 'S' },
  { id: 'annotate', icon: PenLine, shortcut: 'T' },
  { id: 'signature', icon: Signature, shortcut: 'G' },
  { id: 'layout', icon: Move, shortcut: 'L', hidden: true },
];

export function ToolBar() {
  const { t } = useTranslation();
  const active = useToolStore((state) => state.active);

  return (
    <nav aria-label={t('tools.label')} className="border-border border-t bg-surface">
      <ul className="flex gap-1 overflow-x-auto px-2 py-1.5 md:justify-center">
        {TOOLS.filter((tool) => !tool.hidden).map(({ id, icon: Icon, shortcut }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={active === id}
              onClick={() => toggleTool(id)}
              title={`${t(`tools.${id}`)} (${shortcut})`}
              className={cn(
                'flex min-w-16 flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-muted-foreground text-xs transition-colors',
                'hover:bg-surface-muted hover:text-foreground',
                'aria-pressed:bg-accent-soft aria-pressed:text-accent',
              )}
            >
              <Icon aria-hidden className="size-5" />
              {t(`tools.${id}`)}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
