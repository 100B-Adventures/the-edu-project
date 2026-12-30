import { QuestionImage } from '@/features/open-challenge/components/solve/question-image';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('mvph 디자인 QA: 연결이 끊겨도 받은 문제 그림은 남는다', () => {
  afterEach(cleanup);

  it('화면이 다시 그려져도 그림 주소를 다시 넣지 않는다', () => {
    const view = (hint: string) => (
      <QuestionImage
        src="https://example.com/q.png"
        alt="문제"
        errorHint={hint}
      />
    );
    const { rerender } = render(view('a'));
    const img = screen.getByAltText('문제') as HTMLImageElement;
    const assigned = vi.spyOn(img, 'src', 'set');

    rerender(view('b'));
    rerender(view('c'));

    expect(assigned).not.toHaveBeenCalled();
  });
});
