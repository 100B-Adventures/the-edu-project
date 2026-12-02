import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LevelIntro, LevelIntroHeading } from './level-intro';

const baseProps = {
  readiness: [false, false, false],
  onToggle: vi.fn(),
  privacyConsent: false,
  onPrivacyConsent: vi.fn(),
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
      '오독공은아무나 받지 않아요'
    );
    expect(
      screen.getByRole('group', { name: '이런 학생을 받아요' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: '25분 뒤 받는 것' })
    ).toBeInTheDocument();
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

  test('T-LVI-3 세 칸과 개인정보 동의가 있어야 시작이 열리고 눌리면 onStart 를 부른다', () => {
    const onStart = vi.fn();
    render(
      <LevelIntro
        {...baseProps}
        readiness={[true, true, true]}
        privacyConsent
        onStart={onStart}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
    );
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  test('T-LVI-4 세 칸이 차도 개인정보 동의가 없으면 시작은 닫혀 있다', () => {
    render(
      <LevelIntro
        {...baseProps}
        readiness={[true, true, true]}
      />
    );
    expect(
      screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
    ).toBeDisabled();
  });
});
