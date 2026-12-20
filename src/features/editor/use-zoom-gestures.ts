import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { setZoom, useZoomStore, type ZoomFocus } from './zoom-store';

/** A spot on the page (0..1 on each axis) and where on screen it belongs. */
interface Anchor extends ZoomFocus {
  x: number;
  y: number;
}

/** How fast Ctrl+scroll and trackpad pinches zoom. */
const WHEEL_SPEED = 0.01;
/** A mouse wheel notch reports about 100; without a cap one notch would jump most of the range. */
const MAX_WHEEL_STEP = 25;

/**
 * Pinch, Ctrl+scroll, and keeping the same spot of the page in place while the zoom changes.
 * Panning is plain scrolling, so wheels, trackpads, touch, scroll bars and keys all work.
 */
export function useZoomGestures(
  scrollerRef: RefObject<HTMLElement | null>,
  pageRef: RefObject<HTMLElement | null>,
  zoom: number,
): void {
  const anchorRef = useRef<Anchor | null>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const anchorAt = (focus: ZoomFocus): Anchor | null => {
      const rect = pageRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return null;
      return {
        ...focus,
        x: (focus.clientX - rect.left) / rect.width,
        y: (focus.clientY - rect.top) / rect.height,
      };
    };

    // Runs before React lays out the new size, while the page still shows the old zoom.
    const unsubscribe = useZoomStore.subscribe((state, previous) => {
      if (state.zoom === previous.zoom || state.pinching) return;
      const view = scroller.getBoundingClientRect();
      anchorRef.current = anchorAt(
        state.focus ?? {
          clientX: view.left + view.width / 2,
          clientY: view.top + view.height / 2,
        },
      );
    });

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      // Otherwise the browser zooms the whole app.
      event.preventDefault();
      const step = Math.max(-MAX_WHEEL_STEP, Math.min(MAX_WHEEL_STEP, event.deltaY));
      setZoom(useZoomStore.getState().zoom * Math.exp(-step * WHEEL_SPEED), {
        clientX: event.clientX,
        clientY: event.clientY,
      });
    };

    let pinch: { distance: number; zoom: number; anchor: Anchor | null } | null = null;
    const measure = (touches: TouchList) => {
      const [a, b] = [touches[0], touches[1]];
      if (!a || !b) return null;
      return {
        distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
        clientX: (a.clientX + b.clientX) / 2,
        clientY: (a.clientY + b.clientY) / 2,
      };
    };
    const onTouchStart = (event: TouchEvent) => {
      const fingers = event.touches.length === 2 ? measure(event.touches) : null;
      if (!fingers) return;
      const { distance, ...focus } = fingers;
      pinch = { distance, zoom: useZoomStore.getState().zoom, anchor: anchorAt(focus) };
      useZoomStore.setState({ pinching: true });
    };
    const onTouchMove = (event: TouchEvent) => {
      const fingers = pinch && measure(event.touches);
      if (!pinch || !fingers) return;
      event.preventDefault();
      const { distance, ...focus } = fingers;
      // The spot between the fingers follows them, so a pinch also pans.
      anchorRef.current = pinch.anchor && { ...pinch.anchor, ...focus };
      const before = useZoomStore.getState().zoom;
      setZoom((pinch.zoom * distance) / pinch.distance);
      if (useZoomStore.getState().zoom === before) settle(scroller, pageRef.current, anchorRef);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!pinch || event.touches.length >= 2) return;
      pinch = null;
      useZoomStore.setState({ pinching: false });
    };

    // React listens passively to wheel and touch, which would make preventDefault a no-op.
    scroller.addEventListener('wheel', onWheel, { passive: false });
    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', onTouchEnd);
    scroller.addEventListener('touchcancel', onTouchEnd);
    return () => {
      unsubscribe();
      scroller.removeEventListener('wheel', onWheel);
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', onTouchEnd);
      scroller.removeEventListener('touchcancel', onTouchEnd);
      useZoomStore.setState({ pinching: false });
    };
  }, [scrollerRef, pageRef]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once the new zoom is laid out
  useLayoutEffect(() => {
    if (scrollerRef.current) settle(scrollerRef.current, pageRef.current, anchorRef);
  }, [zoom, scrollerRef, pageRef]);
}

/** Scrolls so the anchored spot is back under the cursor or fingers. */
function settle(
  scroller: HTMLElement,
  page: HTMLElement | null,
  anchorRef: RefObject<Anchor | null>,
): void {
  const anchor = anchorRef.current;
  anchorRef.current = null;
  if (!anchor || !page) return;
  const rect = page.getBoundingClientRect();
  scroller.scrollLeft += rect.left + anchor.x * rect.width - anchor.clientX;
  scroller.scrollTop += rect.top + anchor.y * rect.height - anchor.clientY;
}
