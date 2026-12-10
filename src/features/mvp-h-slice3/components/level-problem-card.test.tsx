import { renderWithProviders } from '@/tests/utils';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LevelProblemCard } from './level-problem-card';

// jsdom 에는 indexedDB 가 없어 필기 패드는 빈 상자로 바꾼다(획 저장은 shared/drawing 몫).
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  SolutionDrawingPad: () => <div data-testid="drawing-pad-stub" />,
}));

const problem = {
  problemSetId: 178,
  problemRef: 'S5-1',
  prompt: '2x + 3 = 11일 때 x의 값은?',
  imageUrl: null,
  choices: ['2', '3', '4', '5'],
  point: 10,
  submittedAnswer: null,
  handwritingMediaId: null,
};

describe('레벨 테스트 문제 카드(승인 시안 level.html probs)', () => {
  test('T-LT-UI 문제와 풀이 업로드를 두 패널로 나누고 답 선택 기능을 보존한다', () => {
    render(
      <LevelProblemCard
        index={0}
        problem={problem}
        draft={{
          selectedAnswer: '2',
          elapsedSeconds: 0,
          handwritingMediaId: null,
        }}
        onAnswerChange={vi.fn()}
        onAnswerSave={vi.fn()}
        onUpload={vi.fn()}
      />
    );

    expect(screen.getByTestId('level-problem-answer-pane')).toBeVisible();
    expect(screen.getByTestId('level-problem-upload-pane')).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: '2' })).toBeChecked();
    expect(screen.getByRole('button', { name: '필기 PNG 선택' })).toBeEnabled();
  });

  test('T-LT-UI-IMAGE 문제 이미지가 있으면 글 문제 대신 시험지 이미지를 우선한다', () => {
    render(
      <LevelProblemCard
        index={0}
        problem={{
          ...problem,
          imageUrl: 'https://media.example/q4003.png',
        }}
        draft={{
          selectedAnswer: '',
          elapsedSeconds: 0,
          handwritingMediaId: null,
        }}
        onAnswerChange={vi.fn()}
        onAnswerSave={vi.fn()}
        onUpload={vi.fn()}
      />
    );

    expect(screen.getByRole('img', { name: '1번 문제' })).toHaveAttribute(
      'src',
      'https://media.example/q4003.png'
    );
    expect(screen.queryByText(problem.prompt)).not.toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
  });

  test('T-ELM-LV6 주 버튼이 편집 셸을 열고, 셸 안에서도 필기 업로드 칸이 있으며 닫으면 돌아온다', () => {
    renderWithProviders(
      <LevelProblemCard
        index={0}
        problem={problem}
        draft={{
          selectedAnswer: '',
          elapsedSeconds: 0,
          handwritingMediaId: null,
        }}
        onAnswerChange={vi.fn()}
        onAnswerSave={vi.fn()}
        onUpload={vi.fn()}
      />
    );
    expect(screen.queryByTestId('level-solve-shell')).toBeNull();
    fireEvent.click(screen.getByTestId('level-open-shell'));
    expect(screen.getByTestId('level-solve-shell')).toBeTruthy();
    expect(screen.getByLabelText('1번 필기 PNG')).toBeTruthy();
    // 직접 쓴 필기를 PNG 로 올리는 버튼은 쓴 획이 없으면 눌리지 않는다
    expect(screen.getByTestId('level-export-drawing')).toBeDisabled();
    // 비회원: 해설·예전 풀이 런처가 없다
    expect(screen.queryByText('해설')).toBeNull();
    fireEvent.click(screen.getByTestId('level-close-shell'));
    expect(screen.queryByTestId('level-solve-shell')).toBeNull();
  });
});
