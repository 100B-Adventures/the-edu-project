import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { EMPTY_LEVEL_FORM } from '../model/level-form';
import { LevelForm } from './level-form';
import { LevelFrame } from './level-step-rail';

const view = () =>
  render(
    <LevelForm
      form={EMPTY_LEVEL_FORM}
      onChange={vi.fn()}
      canNext={false}
      privacyConsent={false}
      onPrivacyConsent={vi.fn()}
      onBack={vi.fn()}
      onNext={vi.fn()}
    />
  );

describe('레벨 정보 입력 시안 3.1.9 모양', () => {
  test('아래 단추는 1024 부터 글자 폭, 그 아래는 나눠 갖는다', () => {
    view();
    const nav = screen.getByTestId('level-form-nav');
    nav
      .querySelectorAll('button')
      .forEach((button) =>
        expect(button).toHaveClass('flex-1', 'shell:flex-none', 'h-14')
      );
  });

  test('최근 성적은 이름 칸이 넓고 등급 칸이 140px 이다', () => {
    view();
    const name = screen.getByRole('textbox', { name: '시험 이름' });
    expect(name).toHaveClass('rounded-xl');
    expect(name.parentElement).toHaveClass('grid-cols-[minmax(0,1fr)_8.75rem]');
  });

  test('정보 입력 머리는 40px 제목이고 리포트 띠가 없다', () => {
    render(
      <LevelFrame
        step="form"
        eyebrow="1 / 3"
        title="지금 어디쯤인지 알려 주세요"
        description="안내"
        descriptionAsNote
      >
        <p />
      </LevelFrame>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass(
      'text-odok-level-title'
    );
    expect(screen.queryByTestId('level-route')).not.toBeInTheDocument();
  });

  test('거절: 결과 머리에는 소개 화면의 띠를 그리지 않는다', () => {
    render(
      <LevelFrame
        step="result"
        eyebrow="AI 학습 리포트"
        title=""
        description="설명"
        heading={<h1>제목</h1>}
      >
        <p />
      </LevelFrame>
    );
    expect(screen.queryByTestId('level-route')).not.toBeInTheDocument();
  });
});
