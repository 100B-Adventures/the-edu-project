import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import type { LevelResult } from '../model/types';
import { LevelResultHeading, LevelResultReport } from './level-result-report';

const report: NonNullable<LevelResult['report']> = {
  totalScore: 20,
  gauge: [{ name: 'LEVEL-1', score: 10 }],
  sections: [{ name: 'LEVEL-1', score: 10, comment: '정답을 확인했어요.' }],
  styleComment: '',
  disclaimer: '선생님 확인 전 참고 결과예요.',
  habits: [
    { key: 'concept', grade: 'A-', comment: '개념을 설명했어요.' },
    { key: 'note', grade: 'C', comment: '줄을 나눠 적어요.' },
  ],
  expectedGrade: 3,
  targetGrade: 2,
  confidence: 82,
  handwritingImageUrl: null,
};

describe('MVP-H 레벨 결과 리포트', () => {
  test('T-LR-1 영역 막대는 풀이 습관 이름을 쓰고 문항 식별자를 보이지 않는다', () => {
    render(
      <LevelResultReport
        report={report}
        hasHandwriting={false}
      />
    );
    expect(
      screen
        .getAllByTestId('level-result-gauge-row')
        .map((row) => row.textContent)
    ).toEqual(['개념 설명85', '노트 습관45']);
    expect(screen.queryByText(/LEVEL-/)).toBeNull();
    expect(screen.getByText('1번 문제')).toBeInTheDocument();
  });

  test('T-LR-2 30자를 넘는 AI 요약도 문항 코멘트와 함께 전문이 보인다', () => {
    const summary =
      '조건 문장을 식으로 옮기는 단계에서 자주 멈춰요. 문제를 읽으며 조건마다 번호를 붙여 보세요.';
    render(
      <LevelResultReport
        report={report}
        hasHandwriting={false}
        summary={summary}
      />
    );
    expect(screen.getByText(summary)).toBeInTheDocument();
    expect(screen.getByText('정답을 확인했어요.')).toBeInTheDocument();
  });

  test('T-LR-3 거절: 습관 값이 하나뿐이면 같은 값을 우선 처방으로 되풀이하지 않는다', () => {
    render(
      <LevelResultReport
        report={{ ...report, habits: [report.habits![0]!] }}
        hasHandwriting={false}
      />
    );
    expect(screen.getAllByText('A- 개념')).toHaveLength(1);
  });

  test.each([
    ['서연', '서연은 지금'],
    ['민서', '민서는 지금'],
  ])('T-LR-4 제목 조사: %s', (name, lead) => {
    render(<LevelResultHeading name={name} />);
    expect(screen.getByRole('heading').textContent).toContain(lead);
  });
});
