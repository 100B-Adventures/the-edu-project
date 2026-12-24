import { QuestionBody } from '@/features/open-challenge/components/solve/question-body';
import { fireEvent, render, screen } from '@testing-library/react';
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

describe('#916 후속: 지문·그림 오류·외부 주소', () => {
  const body = (text: string, imageUrl: string) => (
    <QuestionBody
      number="7."
      text={text}
      imageUrl={imageUrl}
      imageAlt="문제"
    />
  );
  const STEM = '그림의 삼각형에서 빗변의 길이를 구하시오.';

  it('QB-3 그림이 있어도 실제 지문은 화면에 보인다', () => {
    render(body(STEM, '/q.png'));
    expect(screen.getByText(STEM)).not.toHaveClass('sr-only');
  });

  it('QB-4 채점 뒤 자리 채움 문구도 그림이 있으면 숨긴다', () => {
    const text = '문제 이미지를 보고 답을 선택했어요.';
    render(body(text, '/q.png'));
    expect(screen.getByText(text)).toHaveClass('sr-only');
  });

  it('QB-5 같은 자리에서 그림 주소가 바뀌면 앞 그림의 오류 카드를 지운다', () => {
    const { rerender } = render(body(STEM, '/broken.png'));
    fireEvent.error(screen.getByRole('img', { name: '문제' }));
    expect(
      screen.getByTestId('solve-question-image-error')
    ).toBeInTheDocument();
    rerender(body(STEM, '/next.png'));
    expect(screen.queryByTestId('solve-question-image-error')).toBeNull();
    expect(screen.getByRole('img', { name: '문제' })).toBeInTheDocument();
  });

  it('QB-6 next.config 에 없는 호스트의 그림은 최적화 경로를 거치지 않는다', () => {
    render(body(STEM, 'https://other.example/q.png'));
    expect(screen.getByRole('img', { name: '문제' })).toHaveAttribute(
      'src',
      'https://other.example/q.png'
    );
  });

  it('QB-7 주소 모양이 아닌 값이 와도 화면은 죽지 않고 오류 카드를 보인다', () => {
    render(body(STEM, 'uploads/q.png'));
    expect(
      screen.getByTestId('solve-question-image-error')
    ).toBeInTheDocument();
    expect(screen.getByText(STEM)).toBeInTheDocument();
  });
});
