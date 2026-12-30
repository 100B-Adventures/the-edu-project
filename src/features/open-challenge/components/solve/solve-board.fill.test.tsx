import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SolveBoard } from './solve-board';

const board = (fillToBar: boolean) =>
  render(
    <>
      <div data-testid="edit-bottom-bar" />
      <SolveBoard
        view="split"
        full={false}
        orientation="row"
        fillToBar={fillToBar}
        problem={<p>문제</p>}
        pad={(height) => <p data-testid="pad-height">{height}</p>}
      />
    </>
  );

describe('좌우 두 칸의 풀이 칸 높이', () => {
  const rect = Element.prototype.getBoundingClientRect;
  afterEach(() => {
    Element.prototype.getBoundingClientRect = rect;
    vi.restoreAllMocks();
  });

  const geometry = () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(80);
    Element.prototype.getBoundingClientRect = () => ({ top: 74 }) as DOMRect;
  };

  it('fillToBar 면 머리 아래부터 막대 위 16px 까지 채운다', () => {
    geometry();
    board(true);
    expect(screen.getByTestId('pad-height')).toHaveTextContent('730');
  });

  it('fillToBar 가 아니면 화면 높이에서 260 을 뺀 값 그대로다', () => {
    geometry();
    board(false);
    expect(screen.getByTestId('pad-height')).toHaveTextContent('640');
  });

  it('위쪽 안내 카드가 뒤늦게 생기면 다시 잰다', async () => {
    let top = 74;
    geometry();
    Element.prototype.getBoundingClientRect = () => ({ top }) as DOMRect;
    board(true);
    expect(screen.getByTestId('pad-height')).toHaveTextContent('730');
    const card = document.createElement('div');
    top = 174;
    act(() => {
      document.body.prepend(card);
    });
    await waitFor(() =>
      expect(screen.getByTestId('pad-height')).toHaveTextContent('630')
    );
    card.remove();
  });
});
