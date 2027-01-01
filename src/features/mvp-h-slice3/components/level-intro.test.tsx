import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LevelIntro, LevelIntroHeading, LevelRoute } from './level-intro';

const baseProps = {
  readiness: [false, false, false],
  onToggle: vi.fn(),
  aiConsent: false,
  onAiConsent: vi.fn(),
  onStart: vi.fn(),
};

describe('레벨 테스트 첫 화면(시안 level.html intro)', () => {
  test('T-LVI-1 큰 제목 둘째 줄이 주황이고 받는 학생 묶음·25분 뒤 받는 것이 있다', () => {
    render(
      <>
        <LevelIntroHeading />
        <LevelIntro {...baseProps} />
      </>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '25분 뒤,내 풀이가 리포트가 돼요'
    );
    expect(
      screen.getByRole('group', { name: '이런 학생을 받아요' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: '25분 뒤 받는 것' })
    ).toBeInTheDocument();
  });

  test('T-LVI-9 결과 예시에 노트 습관 5단계 점·지우 메모·풀이 번호 표시가 있다(시안 .lv5 · .personal-note · .an)', () => {
    render(<LevelIntro {...baseProps} />);
    const steps = screen.getByTestId('level-habit-steps');
    expect(steps.querySelectorAll('li')).toHaveLength(5);
    expect(steps.querySelector('[data-state="current"]')).toHaveTextContent(
      '2'
    );
    expect(screen.getByTestId('level-personal-note')).toHaveTextContent(
      '지우가 적은'
    );
    const callouts = screen.getAllByTestId('level-solution-callout');
    expect(callouts.map((node) => node.textContent)).toEqual([
      '1정의 누락',
      '2조건 표시',
    ]);
  });

  test('T-LVI-2 세 칸을 채우기 전 버튼은 n/3 문구로 닫혀 있다', () => {
    render(
      <LevelIntro
        {...baseProps}
        readiness={[true, false, false]}
      />
    );
    expect(
      screen.getByRole('button', { name: '1/3 · 셋 다 맞으면 시작' })
    ).toBeDisabled();
  });

  test('T-LVI-3 세 칸만 채우면 시작이 열리고(개인정보 동의 칸은 없다, A027) 눌리면 onStart 를 부른다', () => {
    const onStart = vi.fn();
    render(
      <LevelIntro
        {...baseProps}
        readiness={[true, true, true]}
        onStart={onStart}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
    );
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  test('T-LVI-4 개인정보 체크 칸은 없고 시작 글 아래에 안내 한 줄만 있다(A027)', () => {
    render(
      <LevelIntro
        {...baseProps}
        readiness={[true, true, true]}
      />
    );
    expect(screen.queryByLabelText(/개인정보 처리/)).toBeNull();
    expect(screen.queryByTestId('level-privacy-note')).toBeNull();
    expect(
      screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
    ).toBeEnabled();
  });
});

describe('레벨 첫 화면 시안 대조(D4·D6)', () => {
  test('T-LVI-10 제목 둘째 줄은 중간에서 꺾이지 않는다(시안 .ia h1.big em)', () => {
    render(<LevelIntroHeading />);
    expect(screen.getByText('내 풀이가 리포트가 돼요')).toHaveClass(
      'whitespace-nowrap'
    );
  });

  test('T-LVI-13 1280~1319 의 좁은 2단 칸에서는 제목이 칸 폭에 맞춰 줄어 옆 카드를 덮지 않는다', () => {
    render(
      <LevelIntro
        {...baseProps}
        header={<LevelIntroHeading />}
      />
    );
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.className).toContain(
      'text-[length:min(var(--type-display-intro-size),11.2cqw)]'
    );
    expect(heading.className).toContain(
      '@min-intro-title:text-[length:var(--type-display-intro-size)]'
    );
    expect(heading.parentElement).toHaveClass('@container');
  });

  test('T-LVI-11 맨 위 한 줄 앞에 점 3개가 있다(시안 .v318-route i)', () => {
    render(<LevelRoute />);
    expect(screen.getByTestId('level-route-dots').children).toHaveLength(3);
  });
});

describe('레벨 첫 화면 색·배치 시안 대조', () => {
  test('T-LVI-12 시작 단추 아래 안내는 가운데, 습관 5칸은 선으로 잇고 지금 칸만 채운다', () => {
    render(<LevelIntro {...baseProps} />);
    expect(screen.getByText(/떨어져도 지금 수준과/)).toHaveClass('text-center');
    const steps = screen.getByTestId('level-habit-steps');
    expect(steps).toHaveClass('justify-between', 'before:h-0.5');
    const [done, current] = Array.from(steps.querySelectorAll('li'));
    expect(done).toHaveClass('text-orange-9', 'bg-white');
    expect(current).toHaveClass('bg-orange-9', 'ring-4');
  });

  test('T-LVI-KEY 시작 버튼은 주 행동 주황(key)이다(D-193)', () => {
    render(
      <LevelIntro
        {...baseProps}
        readiness={[true, true, true]}
      />
    );
    expect(
      screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
    ).toHaveClass('bg-odok-key', 'border-odok-key');
  });
});
