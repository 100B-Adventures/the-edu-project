import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StudentGate } from './student-gate';

describe('막힘 화면(시안 _shell.js gate)', () => {
  it('T-GATE-1 비회원은 로그인 유도와 레벨 테스트 링크를 보인다', () => {
    render(<StudentGate kind="anon" />);
    expect(screen.getByText('로그인하면 이어서 볼 수 있어요')).toBeVisible();
    expect(
      screen.getByRole('link', { name: '카카오로 3초 로그인' })
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('link', { name: '레벨 테스트 먼저 받기' })
    ).toHaveAttribute('href', '/level');
  });

  it('T-GATE-2 선생님은 학생 현황으로 안내한다', () => {
    render(<StudentGate kind="teacher" />);
    expect(screen.getByText('학생 화면이에요')).toBeVisible();
    expect(screen.getByRole('link', { name: '학생 현황으로' })).toBeVisible();
  });

  it('T-GATE-3 58일 미결제는 레벨 테스트로 안내한다', () => {
    render(<StudentGate kind="unpaid" />);
    expect(screen.getByText('58일 프로그램 학생 화면이에요')).toBeVisible();
    expect(
      screen.getByRole('link', { name: '레벨 테스트 받기 · 15분' })
    ).toHaveAttribute('href', '/level');
  });

  it('T-GATE-4 1:1 학생은 그 역할 화면이 아니라고 알리고 내 학습으로 보낸다', () => {
    render(
      <StudentGate
        kind="other"
        role="one"
      />
    );
    expect(screen.getByText('1:1 수업 화면이 아니에요')).toBeVisible();
    expect(screen.getByRole('link', { name: '내 학습으로' })).toBeVisible();
  });
});

describe('StudentGate 로그인 뒤 원래 화면으로 (PRD AC-90f·AC-64b)', () => {
  it('T-GATE-RT-1 지금 보던 주소가 로그인 주소의 redirect 로 붙는다', async () => {
    window.history.pushState({}, '', '/teachers/kim?tab=lesson');
    render(<StudentGate kind="anon" />);
    expect(await screen.findByRole('link', { name: /로그인/ })).toHaveAttribute(
      'href',
      '/login?redirect=%2Fteachers%2Fkim%3Ftab%3Dlesson'
    );
    window.history.pushState({}, '', '/');
  });
  it('T-GATE-RT-2 로그인 화면 자신에서는 redirect 를 붙이지 않는다', async () => {
    window.history.pushState({}, '', '/login');
    render(<StudentGate kind="anon" />);
    expect(screen.getByRole('link', { name: /로그인/ })).toHaveAttribute(
      'href',
      '/login'
    );
    window.history.pushState({}, '', '/');
  });
});
