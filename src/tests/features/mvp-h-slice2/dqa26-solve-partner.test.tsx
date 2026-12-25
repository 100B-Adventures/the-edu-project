import { ChallengeHistoryDialog } from '@/features/open-challenge/components/solve/challenge-history-dialog';
import { ChoiceList } from '@/features/open-challenge/components/solve/choice-list';
import { QuestionBody } from '@/features/open-challenge/components/solve/question-body';
import { SolvePaperPartner } from '@/features/open-challenge/components/solve/solve-paper-partner';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useMyOpenChallengeDetailQuery: () => ({
    data: { attempts: [], reviews: [] },
    isLoading: false,
    isError: false,
  }),
}));

const STEM = '함수 f(x)의 극댓값을 구하시오.';
const FALLBACK = '문제 이미지를 보고 답을 선택해 주세요.';
// next/image 가 렌더 중에 던지는 주소
const BAD_SRC = 'images/q.png';
const TWO_DIGITS = ['12', '24', '36', '48', '60'];

const partner = (questionText: string, questionImageUrl: string) =>
  ({
    id: 9,
    subject: '수학',
    topic: '미분',
    questionNumber: 24,
    points: 3,
    questionText,
    questionImageUrl,
    choices: TWO_DIGITS,
  }) as never;

describe('#923 후속: 짝 문제 칸', () => {
  it('PT-1 그림 주소가 이상해도 화면이 죽지 않고 오류 카드가 뜬다', () => {
    render(
      <SolvePaperPartner
        partner={partner(STEM, BAD_SRC)}
        search=""
      />
    );
    expect(
      screen.getByTestId('solve-question-image-error')
    ).toBeInTheDocument();
    expect(screen.getByTestId('solve-pair-go')).toBeInTheDocument();
    // 짝 문제 칸에는 필기 칸이 없다.
    expect(screen.queryByText('필기 칸은 그대로 쓸 수 있어요')).toBeNull();
  });

  it('PT-2 허용 목록에 없는 호스트의 그림은 최적화 경로를 거치지 않고, 실제 지문은 보인다', () => {
    render(
      <SolvePaperPartner
        partner={partner(STEM, 'https://other.example/q.png')}
        search=""
      />
    );
    expect(
      screen.getByRole('img', { name: '미분 문제 이미지' })
    ).toHaveAttribute('src', 'https://other.example/q.png');
    expect(screen.getByText(STEM)).not.toHaveClass('sr-only');
  });

  it('PT-3 그림이 있는 자리 채움 문구는 낭독기용이다', () => {
    render(
      <SolvePaperPartner
        partner={partner(FALLBACK, '/q.png')}
        search=""
      />
    );
    expect(screen.getByText(FALLBACK)).toHaveClass('sr-only');
  });

  it('PT-4 도전 내역 창도 이상한 그림 주소에서 죽지 않는다', () => {
    render(
      <ChallengeHistoryDialog
        challengeId="9"
        challenge={partner(STEM, BAD_SRC)}
        isOpen
        onOpenChange={vi.fn()}
      />
    );
    expect(
      screen.getByTestId('solve-question-image-error')
    ).toBeInTheDocument();
    expect(screen.queryByText('필기 칸은 그대로 쓸 수 있어요')).toBeNull();
  });
});

describe('#923 후속: 390 두 자리 보기', () => {
  // jsdom 은 배치를 재지 못한다. 실제 좌표는 브라우저 측정이 본다.
  it('CL-1 숫자는 꺾이지 않고, 칸보다 넓은 글 보기는 낱말 사이에서 꺾인다', () => {
    render(
      <ChoiceList
        choices={TWO_DIGITS}
        selected={null}
        onSelect={vi.fn()}
      />
    );
    const option = screen.getByTestId('choice-option-4');
    // shrink-0 + max-w-full = 짧으면 제 너비 한 줄, 칸보다 넓으면 칸 너비에서 꺾인다.
    expect(option).toHaveClass(
      'shrink-0',
      'max-w-full',
      'min-w-touch-min',
      'break-keep',
      'whitespace-normal'
    );
    expect(option).not.toHaveClass('whitespace-nowrap');
    expect(screen.getByTestId('choice-list')).toHaveClass('flex-wrap');
  });
});

describe('#923 후속: 빈 지문', () => {
  it('QB-8 지문이 빈 문자열이면 빈 문단을 그리지 않는다', () => {
    const { container } = render(
      <QuestionBody
        number="23."
        text=""
        imageUrl="/q.png"
        imageAlt="문제"
      />
    );
    // 남는 문단은 문항 번호 줄 하나다.
    expect(container.querySelectorAll('p')).toHaveLength(1);
  });
});
