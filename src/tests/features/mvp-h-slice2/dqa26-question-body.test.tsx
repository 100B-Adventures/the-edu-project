import { QuestionBody } from '@/features/open-challenge/components/solve/question-body';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const FALLBACK = '문제 이미지를 보고 답을 선택해 주세요.';

describe('#916 풀이·풀이노트·백지의 문제 칸(시안 solve.html .sheet)', () => {
  it('QB-1 그림이 있으면 안내 글은 낭독기용이고 그림은 고정 높이 칸에 넣지 않는다', () => {
    render(
      <QuestionBody
        number="23."
        points={2}
        text={FALLBACK}
        imageUrl="https://r2/q.png"
        imageAlt="문제"
      />
    );
    expect(screen.getByText(FALLBACK)).toHaveClass('sr-only');
    expect(screen.getByText('23.')).toBeInTheDocument();
    expect(screen.getByText('[2점]')).toBeInTheDocument();
    const image = screen.getByRole('img', { name: '문제' });
    expect(image).toHaveAttribute('height', '420');
    expect(image.parentElement).not.toHaveClass('h-80', 'h-64');
  });

  it('QB-2 그림이 없으면 글을 화면에 보인다', () => {
    render(
      <QuestionBody
        number={null}
        text="두 점 사이의 거리를 구하시오."
        imageUrl={null}
        imageAlt="문제"
      />
    );
    expect(screen.getByText(/두 점 사이의 거리/)).not.toHaveClass('sr-only');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
