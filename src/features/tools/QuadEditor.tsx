import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useDocumentStore } from '@/core/document/store';
import type { Page, Point, Quad } from '@/core/document/types';
import { FULL_QUAD, isFullQuad } from '@/core/geometry/quad';
import { useZoomStore } from '@/features/editor/zoom-store';
import { boundingBox, boxToQuad, moveCropCorner, movePerspectiveCorner } from './quad-editing';

interface QuadEditorProps {
  page: Page;
  mode: 'crop' | 'perspective';
  /** Width ÷ height the crop must keep, in screen units; null for free cropping. */
  aspect: number | null;
  width: number;
  height: number;
  /** The canvas showing the page, sampled by the magnifier. */
  canvasRef: RefObject<HTMLCanvasElement | null>;
}

const CORNERS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;
const LOUPE_SIZE = 112;
const LOUPE_ZOOM = 2;
const LOUPE_GAP = 24;

function loupeTop(y: number): number {
  const above = y - LOUPE_SIZE - LOUPE_GAP;
  return above >= 0 ? above : y + LOUPE_GAP;
}

/**
 * Drag handles over the page for crop and perspective. The draft lives here while dragging and
 * is committed once on release, so one drag is one undo step.
 */
export function QuadEditor({ page, mode, aspect, width, height, canvasRef }: QuadEditorProps) {
  const { t } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const [draft, setDraft] = useState<Quad | null>(null);
  const [loupe, setLoupe] = useState<Point | null>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // A second finger means zooming: put the corner back instead of dragging it along.
  const pinching = useZoomStore((state) => state.pinching);
  useEffect(() => {
    if (!pinching) return;
    setDraft(null);
    setLoupe(null);
  }, [pinching]);

  const committed = page.edits.quad ?? FULL_QUAD;
  const shown = draft ?? (mode === 'crop' ? boxToQuad(boundingBox(committed)) : committed);

  function moved(quad: Quad, corner: number, to: Point): Quad {
    return mode === 'crop'
      ? moveCropCorner(quad, corner, to, { width, height }, aspect)
      : movePerspectiveCorner(quad, corner, to);
  }

  function commit(quad: Quad, coalesce?: string) {
    updateEdits(
      [page.id],
      (edits) => {
        edits.quad = isFullQuad(quad) ? undefined : quad;
      },
      { coalesce },
    );
  }

  function pointFrom(event: PointerEvent): Point {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  function drawLoupe(point: Point) {
    const source = canvasRef.current;
    const context = loupeRef.current?.getContext('2d');
    if (!source || !context) return;
    const span = (LOUPE_SIZE / LOUPE_ZOOM) * (source.width / width);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);
    context.drawImage(
      source,
      point.x * source.width - span / 2,
      point.y * source.height - span / 2,
      span,
      span,
      0,
      0,
      LOUPE_SIZE,
      LOUPE_SIZE,
    );
    // Crosshair at the corner being placed, in --accent-on-page.
    context.strokeStyle = '#12855a';
    context.beginPath();
    context.moveTo(LOUPE_SIZE / 2, 0);
    context.lineTo(LOUPE_SIZE / 2, LOUPE_SIZE);
    context.moveTo(0, LOUPE_SIZE / 2);
    context.lineTo(LOUPE_SIZE, LOUPE_SIZE / 2);
    context.stroke();
  }

  function onHandleDown(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraft(shown);
  }

  function onHandleMove(corner: number, event: PointerEvent<HTMLButtonElement>) {
    if (!draft) return;
    const next = moved(draft, corner, pointFrom(event));
    setDraft(next);
    const at = next[corner] as Point;
    setLoupe(at);
    drawLoupe(at);
  }

  function onHandleUp() {
    if (draft) commit(draft);
    setDraft(null);
    setLoupe(null);
  }

  function onHandleKey(corner: number, event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 0.02 : 0.005;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    const from = shown[corner] as Point;
    commit(moved(shown, corner, { x: from.x + delta[0], y: from.y + delta[1] }), `quad:${page.id}`);
  }

  const points = shown.map((p) => `${p.x * width},${p.y * height}`);

  return (
    <>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-visible"
      >
        <path
          d={`M0 0H${width}V${height}H0Z M${points.join(' L')}Z`}
          fillRule="evenodd"
          className="fill-black/45"
        />
        <polygon points={points.join(' ')} className="fill-none stroke-2 stroke-accent-on-page" />
      </svg>

      {shown.map((point, corner) => (
        <button
          key={CORNERS[corner]}
          type="button"
          aria-roledescription={t('quad.handle')}
          aria-label={t(`quad.${CORNERS[corner] ?? 'topLeft'}`)}
          onPointerDown={onHandleDown}
          onPointerMove={(event) => onHandleMove(corner, event)}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
          onKeyDown={(event) => onHandleKey(corner, event)}
          style={{ left: point.x * width, top: point.y * height }}
          // A 44 px invisible touch target around a 22 px visible handle.
          className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full outline-none active:cursor-grabbing [&:focus-visible>span]:ring-4 [&:focus-visible>span]:ring-accent/40"
        >
          <span className="size-[22px] rounded-full border-[3px] border-accent-on-page bg-white shadow" />
        </button>
      ))}

      {/* Sits above and beside the finger, which would otherwise hide the corner. */}
      <canvas
        ref={loupeRef}
        width={LOUPE_SIZE}
        height={LOUPE_SIZE}
        aria-hidden
        className="pointer-events-none absolute rounded-full border-2 border-accent-on-page shadow-lg"
        style={{
          width: LOUPE_SIZE,
          height: LOUPE_SIZE,
          display: loupe ? 'block' : 'none',
          left: loupe
            ? Math.min(width - LOUPE_SIZE, Math.max(0, loupe.x * width - LOUPE_SIZE - 24))
            : 0,
          // Above the finger when there is room, otherwise below it.
          top: loupe ? loupeTop(loupe.y * height) : 0,
        }}
      />
    </>
  );
}
