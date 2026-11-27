import { onSettled, type Accessor } from 'solid-js';

export interface MobileNavSwipeOptions {
  /** Reactive predicate: true only on mobile/small screens when no drawer/modal/popover is open. */
  enabled: Accessor<boolean>;
  /** Called when a qualifying left-to-right swipe gesture is detected. */
  onOpen: () => void;
  /** Optional target element to attach touch listeners to (defaults to `window`). */
  target?: EventTarget;
  /** Left-edge hot zone width in px that takes priority over inner horizontal scrollers. Default 44. */
  edgeZonePx?: number;
}

const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable="true"]';
const KNOWN_SCROLLER_SELECTOR =
  '[data-scroller], .active-tray, .app-mobile-tabs, .app-platform-capsule';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(EDITABLE_SELECTOR));
}

function isInsideScrollableHorizontalRegion(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;

  // Respect explicit horizontal gesture/scroll strips (carousel, filter pills)
  const known = target.closest<HTMLElement>(KNOWN_SCROLLER_SELECTOR);
  if (known) return true;

  let el: HTMLElement | null =
    target instanceof HTMLElement ? target : target.parentElement;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const style = window.getComputedStyle(el);
      const ox = style.overflowX;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollLeft > 2) {
        return true;
      }
    }
    el = el.parentElement;
  }

  return false;
}

/**
 * Passive touch gesture recognizer for opening the left-hand mobile navigation
 * drawer via a left-to-right swipe gesture.
 *
 * Uses passive listeners and local mutable state so 60/120fps native vertical
 * scrolling is never blocked and zero reactive writes run per `touchmove`.
 */
export function useMobileNavSwipe(options: MobileNavSwipeOptions) {
  const edgeZonePx = options.edgeZonePx ?? 44;

  onSettled(() => {
    if (typeof window === 'undefined') return;
    const host: EventTarget = options.target ?? window;

    let tracking = false;
    let lockedHorizontal = false;
    let triggered = false;
    let fromLeftEdge = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocityX = 0; // px / ms (positive = moving right)

    const reset = () => {
      tracking = false;
      lockedHorizontal = false;
      triggered = false;
      fromLeftEdge = false;
      velocityX = 0;
    };

    const triggerOpen = () => {
      if (triggered) return;
      triggered = true;
      tracking = false;
      options.onOpen();
    };

    const onTouchStart = (event: Event) => {
      const e = event as TouchEvent;
      if (!options.enabled()) return;
      if (e.touches.length !== 1) {
        reset();
        return;
      }
      if (isEditableTarget(e.target)) return;

      const touch = e.touches[0];
      if (!touch) return;

      const nearLeftEdge = touch.clientX >= 0 && touch.clientX <= edgeZonePx;

      if (!nearLeftEdge && isInsideScrollableHorizontalRegion(e.target)) {
        return;
      }

      tracking = true;
      lockedHorizontal = false;
      triggered = false;
      fromLeftEdge = nearLeftEdge;
      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      lastTime = performance.now();
      velocityX = 0;
    };

    const onTouchMove = (event: Event) => {
      const e = event as TouchEvent;
      if (!tracking) return;
      if (e.touches.length !== 1 || !options.enabled()) {
        reset();
        return;
      }

      const touch = e.touches[0];
      if (!touch) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocityX = (touch.clientX - lastX) / dt;
      lastX = touch.clientX;
      lastTime = now;

      if (!lockedHorizontal) {
        // Bail immediately on vertical scroll or leftward swipe
        if (absDy > 10 && absDy > absDx * 0.8) {
          reset();
          return;
        }
        if (dx < -8) {
          reset();
          return;
        }
        if (dx >= 10 && absDx > absDy * 1.25) {
          lockedHorizontal = true;
        } else {
          return;
        }
      }

      // Open immediately during a long deliberate rightward pull
      if (dx >= 112) {
        triggerOpen();
      }
    };

    const onTouchEnd = (event: Event) => {
      const e = event as TouchEvent;
      if (!tracking) return;

      const touch = e.changedTouches[0];
      const endX = touch ? touch.clientX : lastX;
      const endY = touch ? touch.clientY : startY;
      const dx = endX - startX;
      const dy = endY - startY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      const distanceThreshold = fromLeftEdge ? 40 : 56;
      const isHorizontalRight = dx > 0 && absDx > absDy * 1.25;
      const passedDistance = dx >= distanceThreshold;
      const passedVelocity = dx >= 28 && velocityX >= 0.35;

      if (
        options.enabled() &&
        isHorizontalRight &&
        (passedDistance || passedVelocity)
      ) {
        triggerOpen();
      }

      reset();
    };

    const onTouchCancel = () => {
      reset();
    };

    host.addEventListener('touchstart', onTouchStart, { passive: true });
    host.addEventListener('touchmove', onTouchMove, { passive: true });
    host.addEventListener('touchend', onTouchEnd, { passive: true });
    host.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      host.removeEventListener('touchstart', onTouchStart);
      host.removeEventListener('touchmove', onTouchMove);
      host.removeEventListener('touchend', onTouchEnd);
      host.removeEventListener('touchcancel', onTouchCancel);
    };
  });
}
