import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useControls } from './use-controls';

const goToNext = vi.fn();
const goToPrevious = vi.fn();
const scrollRef = { current: null };

/** A pointer event. jsdom has no `PointerEvent`, so the type is added to a mouse event. */
const pointerEvent = (type: string, pointerType: string, init: MouseEventInit) =>
  Object.assign(new MouseEvent(type, init), { pointerType });

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const moveTo = (clientY: number, init: MouseEventInit = {}) =>
  act(() => {
    document.dispatchEvent(pointerEvent('pointermove', 'mouse', { clientY, ...init }));
  });

const press = (key: string) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  });

/** Mounts the hook and lets the bar shown on arrival go away. */
const mountHidden = () => {
  const { result } = renderHook(() => useControls({ goToNext, goToPrevious, scrollRef }));
  expect(result.current.isControlsVisible).toBe(true);
  wait(4000);
  expect(result.current.isControlsVisible).toBe(false);
  return () => result.current.isControlsVisible;
};

describe('useControls visibility', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('stays hidden while the mouse moves over the page, near the top or at the bottom', () => {
    const isVisible = mountHidden();
    for (const y of [400, 60, 20, window.innerHeight - 1]) {
      moveTo(y);
      wait(1000);
      expect(isVisible()).toBe(false);
    }
  });

  it('stays hidden when the mouse only passes through the top edge', () => {
    const isVisible = mountHidden();
    moveTo(5);
    wait(100);
    moveTo(200);
    wait(1000);
    expect(isVisible()).toBe(false);

    moveTo(5);
    act(() => {
      document.documentElement.dispatchEvent(new MouseEvent('mouseleave'));
    });
    wait(1000);
    expect(isVisible()).toBe(false);
  });

  it('stays hidden while text is being selected up to the edge', () => {
    const isVisible = mountHidden();
    moveTo(5, { buttons: 1 });
    wait(1000);
    expect(isVisible()).toBe(false);
  });

  it('shows for a mouse resting on the edge, for as long as it is on the bar', () => {
    const isVisible = mountHidden();
    moveTo(5);
    wait(200);
    expect(isVisible()).toBe(true);
    wait(10_000);
    moveTo(40);
    wait(10_000);
    expect(isVisible()).toBe(true);

    moveTo(300);
    wait(600);
    expect(isVisible()).toBe(false);
  });

  it('turns the page without showing, and shows for Tab', () => {
    const isVisible = mountHidden();
    press('ArrowRight');
    expect(goToNext).toHaveBeenCalledOnce();
    expect(isVisible()).toBe(false);
    press('Tab');
    expect(isVisible()).toBe(true);
  });

  it('shows for a touch near the top only', () => {
    const isVisible = mountHidden();
    const tap = (clientY: number) =>
      act(() => {
        document.dispatchEvent(pointerEvent('click', 'touch', { clientY, detail: 1 }));
      });
    tap(400);
    expect(isVisible()).toBe(false);
    tap(40);
    expect(isVisible()).toBe(true);
  });
});
