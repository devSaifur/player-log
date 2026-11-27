import { cleanup, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useMobileNavSwipe } from './use-mobile-nav-swipe';

function createTouchEvent(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  points: { clientX: number; clientY: number }[],
) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', {
    value: type === 'touchend' || type === 'touchcancel' ? [] : points,
  });
  Object.defineProperty(event, 'changedTouches', {
    value: points,
  });
  return event;
}

describe('useMobileNavSwipe', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('opens navigation when swiping left-to-right on mobile', () => {
    const onOpen = vi.fn();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 390,
    });

    const utils = render(() => {
      useMobileNavSwipe({ enabled: () => true, onOpen });
      return <div data-testid="surface">Library</div>;
    });

    const surface = utils.getByTestId('surface');
    surface.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 40, clientY: 220 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 100, clientY: 224 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 120, clientY: 225 }]),
    );

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('ignores vertical scrolls and right-to-left swipes', () => {
    const onOpen = vi.fn();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 390,
    });

    const utils = render(() => {
      useMobileNavSwipe({ enabled: () => true, onOpen });
      return <div data-testid="surface">Library</div>;
    });

    const surface = utils.getByTestId('surface');

    // Vertical scroll
    surface.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 70, clientY: 300 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 80, clientY: 210 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 90, clientY: 140 }]),
    );

    // Swipe right-to-left
    surface.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 270, clientY: 200 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 190, clientY: 202 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 150, clientY: 204 }]),
    );

    expect(onOpen).not.toHaveBeenCalled();
  });

  test('does not hijack horizontal carousel swipes unless starting in the left edge zone', () => {
    const onOpen = vi.fn();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 390,
    });

    const utils = render(() => {
      useMobileNavSwipe({ enabled: () => true, onOpen });
      return (
        <div class="active-tray" data-scroller="">
          <div data-testid="card">Card</div>
        </div>
      );
    });

    const card = utils.getByTestId('card');

    // Mid-screen swipe inside horizontal carousel -> ignored
    card.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 130, clientY: 160 }]),
    );
    card.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 210, clientY: 162 }]),
    );
    card.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 240, clientY: 163 }]),
    );
    expect(onOpen).not.toHaveBeenCalled();

    // Left-edge swipe (within 44px of left edge) -> opens navigation
    card.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 14, clientY: 160 }]),
    );
    card.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 60, clientY: 162 }]),
    );
    card.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 70, clientY: 162 }]),
    );
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('ignores swipes when disabled or starting inside text inputs', () => {
    const onOpen = vi.fn();
    const [enabled, setEnabled] = createSignal(false);
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 390,
    });

    const utils = render(() => {
      useMobileNavSwipe({ enabled, onOpen });
      return (
        <div data-testid="surface">
          <input data-testid="input" />
        </div>
      );
    });

    const surface = utils.getByTestId('surface');
    surface.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 20, clientY: 200 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 110, clientY: 200 }]),
    );
    surface.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 130, clientY: 200 }]),
    );
    expect(onOpen).not.toHaveBeenCalled();

    setEnabled(true);
    const input = utils.getByTestId('input');
    input.dispatchEvent(
      createTouchEvent('touchstart', [{ clientX: 20, clientY: 50 }]),
    );
    input.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: 110, clientY: 50 }]),
    );
    input.dispatchEvent(
      createTouchEvent('touchend', [{ clientX: 130, clientY: 50 }]),
    );
    expect(onOpen).not.toHaveBeenCalled();
  });
});
