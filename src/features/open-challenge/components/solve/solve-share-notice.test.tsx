import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SolveShareNotice } from './solve-share-notice';

describe('SolveShareNotice', () => {
  afterEach(() => vi.unstubAllEnvs());

  test('로그인 학생: 저장 동의를 전제로 말하고 내리는 곳을 알린다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SLICE1', 'on');
    render(<SolveShareNotice isLoggedIn />);
    const notice = screen.getByTestId('solve-share-notice');
    expect(notice).toHaveTextContent('저장에 동의하면');
    expect(notice).toHaveTextContent('‘예전 풀이’ 창에서 내릴 수 있어요');
  });

  test('비로그인: 내릴 수 있다고 말하지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SLICE1', 'on');
    render(<SolveShareNotice isLoggedIn={false} />);
    const notice = screen.getByTestId('solve-share-notice');
    expect(notice).toHaveTextContent('로그인하고 저장에 동의해 제출하면');
    expect(notice).not.toHaveTextContent('내릴 수');
  });

  test('전체 화면은 모든 폭에서, 그 밖에는 1024 이상에서 필기 칸 위로 올린다', () => {
    const view = render(<SolveShareNotice isLoggedIn />);
    expect(screen.getByTestId('solve-share-notice')).not.toHaveClass(
      '-order-1'
    );
    expect(screen.getByTestId('solve-share-notice')).toHaveClass(
      'shell:-order-1'
    );
    view.rerender(
      <SolveShareNotice
        isLoggedIn
        full
      />
    );
    expect(screen.getByTestId('solve-share-notice')).toHaveClass('-order-1');
  });
});
