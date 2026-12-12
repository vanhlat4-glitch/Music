import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePlayer } from '@/store/player';
import { __resetUserActivationForTests, useUserActivation } from '@/hooks/useUserActivation';

describe('useUserActivation', () => {
  let prime: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    __resetUserActivationForTests();
    prime = vi.fn();
    vi.spyOn(usePlayer, 'getState').mockReturnValue({ prime } as unknown as ReturnType<typeof usePlayer.getState>);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as unknown as { userActivation?: unknown }).userActivation;
  });

  it('false cho tới cử chỉ đầu tiên; pointerdown kích hoạt và prime() đúng một lần trong handler', () => {
    const { result } = renderHook(() => useUserActivation());
    expect(result.current).toBe(false);
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
    });
    expect(result.current).toBe(true);
    expect(prime).toHaveBeenCalledTimes(1);
  });

  it('keydown cũng kích hoạt; phím bổ trợ / Esc thì không', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(result.current).toBe(false);
    expect(prime).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    });
    expect(result.current).toBe(true);
    expect(prime).toHaveBeenCalledTimes(1);
  });

  it('tự gỡ listener sau pointerup/keydown (không prime lại)', () => {
    renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
      window.dispatchEvent(new Event('pointerup'));
    });
    expect(prime).toHaveBeenCalledTimes(2); // pointerdown + pointerup (cảm ứng chỉ kích hoạt ở pointerup)
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    });
    expect(prime).toHaveBeenCalledTimes(2);
  });

  const ptr = (type: string, pointerType: string) => {
    const e = new Event(type);
    Object.defineProperty(e, 'pointerType', { value: pointerType });
    return e;
  };

  it('cảm ứng: pointerdown + pointercancel (cú vuốt cuộn) KHÔNG kích hoạt, không prime', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(ptr('pointerdown', 'touch'));
      window.dispatchEvent(ptr('pointercancel', 'touch'));
    });
    expect(result.current).toBe(false);
    expect(prime).not.toHaveBeenCalled();
  });

  it('cảm ứng/bút: pointerup kích hoạt (prime trong handler); chuột: pointerdown kích hoạt', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(ptr('pointerdown', 'touch'));
      window.dispatchEvent(ptr('pointerup', 'touch'));
    });
    expect(result.current).toBe(true);
    expect(prime).toHaveBeenCalledTimes(1);
    __resetUserActivationForTests();
    prime.mockClear();
    const r2 = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(ptr('pointerdown', 'mouse'));
    });
    expect(r2.result.current).toBe(true);
    expect(prime).toHaveBeenCalledTimes(1);
  });

  const touch = (type: string, x: number, y: number) => {
    const e = new Event(type);
    Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] });
    return e;
  };

  it('touchstart -> touchmove 50px -> touchend (cuộn) KHÔNG kích hoạt', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(touch('touchstart', 100, 100));
      window.dispatchEvent(touch('touchmove', 100, 150));
      window.dispatchEvent(touch('touchend', 100, 150));
    });
    expect(result.current).toBe(false);
    expect(prime).not.toHaveBeenCalled();
  });

  it('pointerdown(touch) -> pointercancel -> touchend KHÔNG kích hoạt', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(ptr('pointerdown', 'touch'));
      window.dispatchEvent(ptr('pointercancel', 'touch'));
      window.dispatchEvent(new Event('touchend'));
    });
    expect(result.current).toBe(false);
    expect(prime).not.toHaveBeenCalled();
  });

  it('touchstart -> touchend không di chuyển (chạm) kích hoạt', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(touch('touchstart', 100, 100));
      window.dispatchEvent(touch('touchend', 100, 100));
    });
    expect(result.current).toBe(true);
    expect(prime).toHaveBeenCalledTimes(1);
  });

  it('click và touchend cũng kích hoạt', () => {
    const { result } = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(new Event('touchend'));
    });
    expect(result.current).toBe(true);
    __resetUserActivationForTests();
    const r2 = renderHook(() => useUserActivation());
    act(() => {
      window.dispatchEvent(new Event('click'));
    });
    expect(r2.result.current).toBe(true);
  });

  it('dùng navigator.userActivation.hasBeenActive khi đã có', () => {
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true }, configurable: true });
    const { result } = renderHook(() => useUserActivation());
    expect(result.current).toBe(true);
  });
});
