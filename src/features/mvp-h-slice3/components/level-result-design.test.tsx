import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import type { LevelResult } from '../model/types';
import { LevelResultReport } from './level-result-report';

const report: NonNullable<LevelResult['report']> = {
  totalScore: 20,
  gauge: [],
  sections: [{ name: 'LEVEL-1', score: 10, comment: '정답을 확인했어요.' }],
  styleComment: '',
  disclaimer: '선생님 확인 전 참고 결과예요.',
  habits: [],
  expectedGrade: 3,
  targetGrade: 2,
  confidence: 82,
  handwritingImageUrl: 'https://example.com/photo.png',
};

const view = () =>
  render(
    <LevelResultReport
      report={report}
      hasHandwriting
    />
  );

const loadWith = (width: number) => {
  const image = screen.getByTestId('level-result-handwriting-image');
  Object.defineProperty(image, 'naturalWidth', { value: width });
  fireEvent.load(image);
  return image;
};

describe('레벨 결과 시안 3.1.9 모양', () => {
  test('처방 네 구간은 한 테두리에 붙어 있고 윗줄 색이 시안 순서다', () => {
    view();
    const plan = screen.getByTestId('level-result-plan');
    expect(plan).toHaveClass('border', 'rounded-2xl', 'overflow-hidden');
    expect(plan.className).not.toMatch(/\bgap-/);
    expect(
      screen
        .getAllByTestId('level-result-plan-phase')
        .map((phase) =>
          phase.querySelector('span')!.className.split(' ').at(-1)
        )
    ).toEqual([
      'bg-orange-9',
      'bg-odok-plan-2',
      'bg-odok-plan-3',
      'bg-odok-plan-4',
    ]);
  });

  test('선생님 확인 카드는 흰 바탕이다', () => {
    view();
    expect(screen.getByTestId('level-result-teacher')).toHaveClass('bg-white');
  });

  test('정상 사진은 칸을 채운다', () => {
    view();
    expect(loadWith(1200)).toHaveClass('absolute', 'object-cover');
  });

  test('거절: 아주 작은 사진은 큰 칸을 차지하지 않는다', () => {
    view();
    const image = loadWith(100);
    expect(image).not.toHaveClass('absolute');
    expect(image.parentElement!.className).not.toContain('min-h-');
  });

  test('거절: 못 불러온 사진은 한 줄 안내만 남긴다', () => {
    view();
    fireEvent.error(screen.getByTestId('level-result-handwriting-image'));
    expect(
      screen.getByTestId('level-result-handwriting-failed')
    ).toHaveTextContent('올린 필기 사진을 불러오지 못했어요.');
    expect(
      screen.queryByTestId('level-result-handwriting-image')
    ).not.toBeInTheDocument();
  });
});
