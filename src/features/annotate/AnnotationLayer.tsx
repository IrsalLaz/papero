import type { TFunction } from 'i18next';
import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { measureText } from '@/core/annotate/draw-canvas';
import { cssFont, LINE_HEIGHT } from '@/core/annotate/fonts';
import {
  annotationBox,
  moveAnnotation,
  scaleAboutCentre,
  simplifyPoints,
} from '@/core/annotate/geometry';
import { assetUrl } from '@/core/document/assets';
import type { Annotation, Page, Point, TextAnnotation } from '@/core/document/types';
import { useZoomStore } from '@/features/editor/zoom-store';
import { cn } from '@/lib/cn';
import { selectAnnotation, setAnnotateMode, useAnnotateStore } from './annotate-store';
import { addAnnotation, removeAnnotation, updateAnnotation } from './annotation-commands';
import { samplePaperColor } from './sample-color';

interface AnnotationLayerProps {
  page: Page;
  /** CSS pixels of the page on screen. */
  width: number;
  height: number;
  /** The page canvas, rendered without annotations; whiteout samples its paper colour. */
  canvasRef: RefObject<HTMLCanvasElement | null>;
}

type Gesture =
  | { kind: 'draw'; points: number[] }
  | { kind: 'box'; from: Point; to: Point }
  | { kind: 'move'; id: string; from: Point; to: Point }
  | { kind: 'scale'; id: string; centre: Point; startDistance: number; factor: number }
  | { kind: 'rotate'; id: string; centre: Point; startAngle: number; base: number; angle: number };

/** Snap to straight angles within this many degrees. */
const SNAP_DEGREES = 3;
/** Ink points closer than this share of the page width add nothing visible. */
const MIN_INK_STEP = 0.002;

/**
 * The interactive annotation overlay (PRD F10/F11): draw ink, drag whiteout boxes, type text,
 * and select, move, scale, rotate or delete annotations. Edits land in the store, so each
 * finished gesture is one undo step.
 */
export function AnnotationLayer({ page, width, height, canvasRef }: AnnotationLayerProps) {
  const { t } = useTranslation();
  const store = useAnnotateStore();
  const layerRef = useRef<HTMLDivElement>(null);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const aspect = width / height;

  // Selection does not survive switching pages.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the page changes
  useEffect(() => selectAnnotation(null), [page.id]);

  // A second finger means zooming, so the first one was not drawing after all.
  const pinching = useZoomStore((state) => state.pinching);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when a pinch starts
  useEffect(() => {
    if (!pinching) return;
    setGesture(null);
    const editing = page.edits.annotations.find((a) => a.id === store.editingId);
    if (editing?.kind === 'text' && editing.text === '') finishEditing(editing);
  }, [pinching]);

  function pointFrom(event: PointerEvent): Point {
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  /** In CSS pixels, so angles and distances are not skewed by the page's aspect ratio. */
  function pixels(point: Point): Point {
    return { x: point.x * width, y: point.y * height };
  }

  function preview(annotation: Annotation): Annotation {
    if (!gesture || !('id' in gesture) || gesture.id !== annotation.id) return annotation;
    switch (gesture.kind) {
      case 'move':
        return moveAnnotation(
          annotation,
          gesture.to.x - gesture.from.x,
          gesture.to.y - gesture.from.y,
        );
      case 'scale':
        return scaleAboutCentre(annotation, gesture.factor, aspect);
      case 'rotate':
        return 'rotation' in annotation ? { ...annotation, rotation: gesture.angle } : annotation;
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || store.editingId || pinching) return;
    // Stops the follow-up mousedown from moving focus to the page body, which would blur a text
    // box created by this tap before the user can type in it.
    event.preventDefault();
    const point = pointFrom(event);
    const hit = (event.target as Element).closest<HTMLElement>('[data-annotation-id]');

    if (store.mode === 'pen' || store.mode === 'highlighter') {
      event.currentTarget.setPointerCapture(event.pointerId);
      setGesture({ kind: 'draw', points: [point.x, point.y] });
    } else if (store.mode === 'whiteout') {
      event.currentTarget.setPointerCapture(event.pointerId);
      setGesture({ kind: 'box', from: point, to: point });
    } else if (store.mode === 'text') {
      const box = measureText({ text: '', font: store.font, size: store.fontSize }, aspect);
      const id = addAnnotation(page.id, {
        kind: 'text',
        x: point.x,
        y: point.y - box.height / 2,
        ...box,
        rotation: 0,
        text: '',
        font: store.font,
        size: store.fontSize,
        align: store.align,
        color: store.inkColor,
      });
      useAnnotateStore.setState({ editingId: id });
    } else if (hit?.dataset.annotationId) {
      event.currentTarget.setPointerCapture(event.pointerId);
      selectAnnotation(hit.dataset.annotationId);
      setGesture({ kind: 'move', id: hit.dataset.annotationId, from: point, to: point });
    } else {
      selectAnnotation(null);
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!gesture) return;
    const point = pointFrom(event);
    switch (gesture.kind) {
      case 'draw':
        setGesture({ ...gesture, points: [...gesture.points, point.x, point.y] });
        break;
      case 'box':
      case 'move':
        setGesture({ ...gesture, to: point });
        break;
      case 'scale': {
        const p = pixels(point);
        const distance = Math.hypot(p.x - gesture.centre.x, p.y - gesture.centre.y);
        setGesture({ ...gesture, factor: Math.max(0.1, distance / gesture.startDistance) });
        break;
      }
      case 'rotate': {
        const p = pixels(point);
        const angle =
          gesture.base +
          ((Math.atan2(p.y - gesture.centre.y, p.x - gesture.centre.x) - gesture.startAngle) *
            180) /
            Math.PI;
        const normalized = ((angle % 360) + 360) % 360;
        const snapped = Math.round(normalized / 90) * 90;
        setGesture({
          ...gesture,
          angle: Math.abs(normalized - snapped) < SNAP_DEGREES ? snapped % 360 : normalized,
        });
        break;
      }
    }
  }

  function onPointerUp() {
    const done = gesture;
    setGesture(null);
    if (!done) return;
    switch (done.kind) {
      case 'draw': {
        const highlighter = store.mode === 'highlighter';
        addAnnotation(page.id, {
          kind: 'ink',
          points: simplifyPoints(done.points, MIN_INK_STEP),
          width: highlighter ? store.highlightWidth : store.penWidth,
          color: highlighter ? store.highlightColor : store.inkColor,
          highlighter,
        });
        // Keep drawing: the next stroke should not start by moving this one.
        selectAnnotation(null);
        break;
      }
      case 'box': {
        const box = {
          x: Math.min(done.from.x, done.to.x),
          y: Math.min(done.from.y, done.to.y),
          width: Math.abs(done.to.x - done.from.x),
          height: Math.abs(done.to.y - done.from.y),
        };
        if (box.width < 0.01 || box.height < 0.005) break;
        const canvas = canvasRef.current;
        addAnnotation(page.id, {
          kind: 'whiteout',
          ...box,
          color: canvas ? samplePaperColor(canvas, box) : '#ffffff',
        });
        break;
      }
      default: {
        const annotation = page.edits.annotations.find((a) => a.id === done.id);
        const changed = annotation && preview(annotation);
        if (annotation && changed && changed !== annotation) {
          updateAnnotation(page.id, done.id, () => changed);
        }
      }
    }
  }

  function startHandle(kind: 'scale' | 'rotate', annotation: Annotation, event: PointerEvent) {
    event.stopPropagation();
    layerRef.current?.setPointerCapture(event.pointerId);
    const box = annotationBox(annotation, aspect);
    const centre = pixels({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const p = pixels(pointFrom(event));
    if (kind === 'scale') {
      setGesture({
        kind,
        id: annotation.id,
        centre,
        startDistance: Math.max(1, Math.hypot(p.x - centre.x, p.y - centre.y)),
        factor: 1,
      });
    } else {
      const base = 'rotation' in annotation ? annotation.rotation : 0;
      setGesture({
        kind,
        id: annotation.id,
        centre,
        startAngle: Math.atan2(p.y - centre.y, p.x - centre.x),
        base,
        angle: base,
      });
    }
  }

  function onAnnotationKey(annotation: Annotation, event: KeyboardEvent) {
    const step = event.shiftKey ? 0.02 : 0.002;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step * aspect],
      ArrowDown: [0, step * aspect],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      updateAnnotation(
        page.id,
        annotation.id,
        (a) => moveAnnotation(a, move[0], move[1]),
        `nudge:${annotation.id}`,
      );
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      removeAnnotation(page.id, annotation.id);
    } else if (event.key === 'Enter' && annotation.kind === 'text') {
      event.preventDefault();
      useAnnotateStore.setState({ selectedId: annotation.id, editingId: annotation.id });
    }
  }

  function updateText(annotation: TextAnnotation, text: string) {
    const box = measureText({ ...annotation, text }, aspect);
    updateAnnotation(
      page.id,
      annotation.id,
      (a) => ({ ...(a as TextAnnotation), text, width: box.width, height: box.height }),
      `text:${annotation.id}`,
    );
  }

  function finishEditing(annotation: TextAnnotation) {
    useAnnotateStore.setState({ editingId: null });
    if (annotation.text.trim() === '') removeAnnotation(page.id, annotation.id);
    if (store.mode === 'text') setAnnotateMode('select');
  }

  const drawing = store.mode !== 'select';
  const selected = page.edits.annotations.find((a) => a.id === store.selectedId);

  return (
    <div
      ref={layerRef}
      role="application"
      aria-label={t('annotate.layer')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setGesture(null)}
      className={cn('absolute inset-0 touch-none select-none', drawing && 'cursor-crosshair')}
    >
      {page.edits.annotations.map((original) => {
        const annotation = preview(original);
        return (
          <AnnotationView
            key={annotation.id}
            annotation={annotation}
            width={width}
            height={height}
            selectable={!drawing}
            editing={store.editingId === annotation.id}
            label={describeAnnotation(annotation, t)}
            onKeyDown={(event) => onAnnotationKey(original, event)}
            onTextChange={(text) => updateText(original as TextAnnotation, text)}
            onTextDone={() => finishEditing(original as TextAnnotation)}
          />
        );
      })}

      {gesture?.kind === 'draw' && (
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={width}
          height={height}
        >
          <polyline
            points={pairs(gesture.points)
              .map(([x, y]) => `${x * width},${y * height}`)
              .join(' ')}
            fill="none"
            stroke={store.mode === 'highlighter' ? store.highlightColor : store.inkColor}
            strokeOpacity={store.mode === 'highlighter' ? 0.4 : 1}
            strokeWidth={
              (store.mode === 'highlighter' ? store.highlightWidth : store.penWidth) * width
            }
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {gesture?.kind === 'box' && (
        <div
          aria-hidden
          className="pointer-events-none absolute border-2 border-accent-on-page border-dashed bg-white/70"
          style={{
            left: Math.min(gesture.from.x, gesture.to.x) * width,
            top: Math.min(gesture.from.y, gesture.to.y) * height,
            width: Math.abs(gesture.to.x - gesture.from.x) * width,
            height: Math.abs(gesture.to.y - gesture.from.y) * height,
          }}
        />
      )}

      {selected && !drawing && store.editingId !== selected.id && (
        <SelectionFrame
          annotation={preview(selected)}
          width={width}
          height={height}
          onScale={(event) => startHandle('scale', selected, event)}
          onRotate={(event) => startHandle('rotate', selected, event)}
          scaleLabel={t('annotate.resize')}
          rotateLabel={t('annotate.rotate')}
        />
      )}
    </div>
  );
}

function pairs(points: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length; i += 2) out.push([points[i] ?? 0, points[i + 1] ?? 0]);
  return out;
}

function describeAnnotation(annotation: Annotation, t: TFunction): string {
  switch (annotation.kind) {
    case 'text':
      return t('annotate.describe.text', { text: annotation.text || '…' });
    case 'ink':
      return annotation.highlighter ? t('annotate.describe.highlight') : t('annotate.describe.ink');
    case 'whiteout':
      return t('annotate.describe.whiteout');
    case 'image':
      return t('annotate.describe.image');
  }
}

interface AnnotationViewProps {
  annotation: Annotation;
  width: number;
  height: number;
  selectable: boolean;
  editing: boolean;
  label: string;
  onKeyDown: (event: KeyboardEvent) => void;
  onTextChange: (text: string) => void;
  onTextDone: () => void;
}

function AnnotationView({
  annotation,
  width,
  height,
  selectable,
  editing,
  label,
  onKeyDown,
  onTextChange,
  onTextDone,
}: AnnotationViewProps) {
  const common = {
    'data-annotation-id': annotation.id,
    tabIndex: selectable ? 0 : -1,
    'aria-label': label,
    onKeyDown,
  };

  if (annotation.kind === 'ink') {
    const d = pairs(annotation.points)
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x * width} ${y * height}`)
      .join(' ');
    const strokeWidth = annotation.width * width;
    return (
      <svg
        aria-hidden={!selectable}
        className="pointer-events-none absolute inset-0 overflow-visible"
        width={width}
        height={height}
        style={{ mixBlendMode: annotation.highlighter ? 'multiply' : undefined }}
      >
        <title>{label}</title>
        <path
          d={annotation.points.length === 2 ? `${d} l0 0` : d}
          fill="none"
          stroke={annotation.color}
          strokeOpacity={annotation.highlighter ? 0.4 : 1}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* A wider invisible stroke makes thin lines easy to pick. */}
        <path
          {...common}
          d={d}
          fill="none"
          stroke="transparent"
          strokeWidth={Math.max(strokeWidth, 16)}
          strokeLinecap="round"
          className={cn('outline-none', selectable && 'pointer-events-[stroke] cursor-move')}
        />
      </svg>
    );
  }

  const box = {
    left: annotation.x * width,
    top: annotation.y * height,
    width: annotation.width * width,
    height: annotation.height * height,
    transform:
      'rotation' in annotation && annotation.rotation
        ? `rotate(${annotation.rotation}deg)`
        : undefined,
  };
  const interactive = cn(
    'absolute outline-none focus-visible:ring-2 focus-visible:ring-accent-on-page',
    selectable ? 'pointer-events-auto cursor-move' : 'pointer-events-none',
  );

  if (annotation.kind === 'whiteout') {
    return (
      <button
        {...common}
        type="button"
        className={interactive}
        style={{ ...box, background: annotation.color }}
      />
    );
  }

  if (annotation.kind === 'image') {
    return (
      <button {...common} type="button" className={interactive} style={box}>
        <img
          alt=""
          src={assetUrl(annotation.assetId)}
          draggable={false}
          className="pointer-events-none size-full"
        />
      </button>
    );
  }

  const textStyle = {
    ...box,
    font: cssFont(annotation.font, annotation.size * width),
    lineHeight: LINE_HEIGHT,
    color: annotation.color,
    textAlign: annotation.align,
  } as const;

  if (editing) {
    return (
      <textarea
        // The text tool opens the editor right where the user tapped.
        // biome-ignore lint/a11y/noAutofocus: focus belongs in the text the user just created
        autoFocus
        aria-label={label}
        value={annotation.text}
        rows={Math.max(1, annotation.text.split('\n').length)}
        onChange={(event) => onTextChange(event.currentTarget.value)}
        onBlur={onTextDone}
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.currentTarget.blur();
        }}
        onPointerDown={(event) => event.stopPropagation()}
        className="absolute resize-none overflow-hidden whitespace-pre bg-white/40 p-0 outline-2 outline-accent-on-page outline-dashed"
        style={{ ...textStyle, minWidth: annotation.size * width * 2 }}
      />
    );
  }

  return (
    <button
      {...common}
      type="button"
      className={cn(interactive, 'whitespace-pre p-0')}
      style={textStyle}
    >
      {annotation.text}
    </button>
  );
}

interface SelectionFrameProps {
  annotation: Annotation;
  width: number;
  height: number;
  onScale: (event: PointerEvent) => void;
  onRotate: (event: PointerEvent) => void;
  scaleLabel: string;
  rotateLabel: string;
}

function SelectionFrame({
  annotation,
  width,
  height,
  onScale,
  onRotate,
  scaleLabel,
  rotateLabel,
}: SelectionFrameProps) {
  const box = annotationBox(annotation, width / height);
  const rotation = 'rotation' in annotation ? annotation.rotation : 0;
  const rotatable = annotation.kind === 'text' || annotation.kind === 'image';

  return (
    <div
      className="pointer-events-none absolute border-2 border-accent-on-page border-dashed"
      style={{
        left: box.x * width - 4,
        top: box.y * height - 4,
        width: box.width * width + 8,
        height: box.height * height + 8,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
      }}
    >
      <span
        aria-hidden
        title={scaleLabel}
        onPointerDown={onScale}
        className="pointer-events-auto absolute -right-3 -bottom-3 size-6 cursor-nwse-resize rounded-full border-2 border-accent-on-page bg-white shadow"
      />
      {rotatable && (
        <span
          aria-hidden
          title={rotateLabel}
          onPointerDown={onRotate}
          className="pointer-events-auto absolute -top-9 left-1/2 size-6 -translate-x-1/2 cursor-grab rounded-full border-2 border-accent-on-page bg-white shadow"
        />
      )}
    </div>
  );
}
