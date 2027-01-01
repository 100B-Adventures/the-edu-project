import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useHeldWhilePressed } from './use-held-while-pressed';

const fire = (
  type: string,
  pointerId: number,
  pointerType: string,
  isPrimary = true
) =>
  act(() => {
    window.dispatchEvent(
      Object.assign(new Event(type), { pointerId, pointerType, isPrimary })
    );
  });

const setup = () =>
  renderHook(({ value }) => useHeldWhilePressed(value), {
    initialProps: { value: '앞' },
  });

describe('useHeldWhilePressed', () => {
  it.each(['pen', 'touch', 'mouse'])(
    '%s 떼기를 놓쳐도 같은 종류의 새 첫 접촉을 떼면 새 값이 나온다',
    async (type) => {
      const { result, rerender } = setup();
      fire('pointerdown', 1, type);
      rerender({ value: '뒤' });
      // 1번의 떼기는 오지 않는다.
      fire('pointerdown', 2, type);
      fire('pointerup', 2, type);

      await waitFor(() => expect(result.current).toBe('뒤'));
    }
  );

  it('다른 종류의 첫 접촉은 누르고 있는 것을 지우지 않는다', async () => {
    const { result, rerender } = setup();
    fire('pointerdown', 1, 'pen');
    rerender({ value: '뒤' });
    fire('pointerdown', 2, 'touch');
    fire('pointerup', 2, 'touch');
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

    expect(result.current).toBe('앞');
  });

  it('둘째 손가락(첫 접촉 아님)은 첫 손가락을 지우지 않는다', async () => {
    const { result, rerender } = setup();
    fire('pointerdown', 1, 'touch');
    rerender({ value: '뒤' });
    fire('pointerdown', 2, 'touch', false);
    fire('pointerup', 2, 'touch', false);
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

    expect(result.current).toBe('앞');
  });
});
