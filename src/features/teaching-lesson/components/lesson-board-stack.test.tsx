import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LessonBoardStack } from './lesson-board-stack';

const draw = (photos: string[]) =>
  render(
    <LessonBoardStack
      title="미분계수"
      photos={photos}
      href="/study-rooms/7/note/11"
    />
  );

describe('학생 수업 칸 판서 묶음(A159)', () => {
  it('여러 장이면 누를 때마다 다음 장, 끝에서 처음으로. 수업노트 길은 남는다', () => {
    draw(['https://x.test/1.png', 'https://x.test/2.png']);
    const flip = screen.getByRole('button', {
      name: '미분계수 판서 2장 넘겨 보기',
    });
    fireEvent.click(flip);
    expect(screen.getByAltText('미분계수 판서 2번째 장')).toBeTruthy();
    expect(screen.getByText('판서 2/2')).toBeTruthy();
    fireEvent.click(flip);
    expect(screen.getByAltText('미분계수 판서 첫 장')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: '미분계수 수업노트 열기' })
        .getAttribute('href')
    ).toBe('/study-rooms/7/note/11');
  });

  it('한 장이면 누르면 수업노트로 간다', () => {
    draw(['https://x.test/1.png']);
    expect(screen.queryByRole('button')).toBeNull();
    expect(
      screen.getByRole('link', { name: '미분계수 판서 1장 넘겨 보기' })
    ).toBeTruthy();
  });
});
