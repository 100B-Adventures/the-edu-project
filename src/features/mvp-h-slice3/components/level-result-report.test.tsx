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

  test('T-LR-D2 거절: 습관 카드는 화면 폭 기준 4열을 쓰지 않고 칸 폭이 넉넉할 때만 4열이 된다', () => {
    render(
      <LevelResultReport
        report={report}
        hasHandwriting={false}
      />
    );
    const cards = screen.getAllByTestId('level-result-habit-card');
    const grid = cards[0]!.parentElement!;
    // 1440 에서 레이더 옆 카드 칸은 552px 이다. @xl(576)이면 4열이 2열로 바뀐다.
    expect(grid).toHaveClass('grid-cols-2', '@lg:grid-cols-4');
    expect(grid).not.toHaveClass('shell:grid-cols-4');
    expect(grid.parentElement).toHaveClass('@container');
    expect(grid.parentElement!.parentElement).not.toHaveClass(
      'shell:grid-cols-[minmax(0,1fr)_14rem]'
    );
  });

  test('T-LR-D3 거절: 습관 진단과 58일 처방 문장을 줄 수로 자르지 않는다', () => {
    const comment =
      '문제의 조건을 식으로 옮기지 않아 어떤 조건을 빠뜨렸는지 스스로 확인하기 어려워요. 조건마다 번호를 붙여 적어 보세요.';
    render(
      <LevelResultReport
        report={{
          ...report,
          habits: [{ key: 'condition', grade: 'C+', comment }],
        }}
        hasHandwriting={false}
      />
    );
    expect(screen.getByText(comment).className).not.toContain('line-clamp');
    screen.getAllByTestId('level-result-plan-phase').forEach((phase) => {
      expect(phase.innerHTML).not.toContain('line-clamp');
    });
  });

  test('T-LR-RADAR 거절: 레이더 이름표를 바깥 마름모 안쪽에 두지 않는다(시안 radar())', () => {
    render(
      <LevelResultReport
        report={report}
        hasHandwriting={false}
      />
    );
    const radar = screen.getByTestId('level-result-radar');
    expect(radar.getAttribute('viewBox')).toBe('-34 -4 268 208');
    // 바깥 꼭짓점은 x 30·170. 좌우 이름표의 중심은 그보다 바깥이다.
    const x = (label: string) =>
      [...radar.querySelectorAll('text')]
        .find((text) => text.textContent === label)
        ?.getAttribute('x');
    expect(x('노트 습관')).toBe('10.4');
    expect(x('풀이 끝까지')).toBe('189.6');
  });
});
