import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PublicGnb } from './public-gnb';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

describe('D-154 공개 GNB 클릭 이동', () => {
  it('로고는 로그인 여부와 무관하게 공개 홈(/)으로 간다', () => {
    const { unmount } = render(<PublicGnb />);
    expect(screen.getByLabelText('오독공').closest('a')).toHaveAttribute(
      'href',
      '/'
    );
    unmount();
    render(
      <PublicGnb
        member={{ role: 'ROLE_STUDENT' }}
        profileImageSrc="/p.png"
      />
    );
    expect(screen.getByLabelText('오독공').closest('a')).toHaveAttribute(
      'href',
      '/'
    );
  });

  it('좁은 폰(360 이하)에서도 로고와 단추 글자를 한 줄로 둔다', () => {
    render(<PublicGnb />);
    expect(screen.getByTestId('public-gnb-login').parentElement).toHaveClass(
      'whitespace-nowrap'
    );
    expect(screen.getByLabelText('오독공 홈으로')).toHaveClass('shrink-0');
  });

  it('학생이면 로그인·가입 대신 "내 학습"(/dashboard/student)과 프로필을 보인다', () => {
    render(
      <PublicGnb
        member={{ role: 'ROLE_STUDENT' }}
        profileImageSrc="/p.png"
      />
    );
    expect(screen.getByTestId('public-gnb-entry')).toHaveTextContent('내 학습');
    expect(screen.getByTestId('public-gnb-entry')).toHaveAttribute(
      'href',
      '/dashboard/student'
    );
    expect(screen.getByTestId('public-gnb-profile')).toBeVisible();
    expect(screen.queryByTestId('public-gnb-login')).toBeNull();
    expect(screen.queryByTestId('public-gnb-signup')).toBeNull();
  });

  it('선생님이면 "교무실"(/dashboard/teacher) 진입을 보인다', () => {
    render(
      <PublicGnb
        member={{ role: 'ROLE_TEACHER' }}
        profileImageSrc="/p.png"
      />
    );
    expect(screen.getByTestId('public-gnb-entry')).toHaveTextContent('교무실');
    expect(screen.getByTestId('public-gnb-entry')).toHaveAttribute(
      'href',
      '/dashboard/teacher'
    );
  });

  it('비회원은 로그인·무료 레벨 테스트를 보인다(가입 칸은 없다)', () => {
    render(<PublicGnb />);
    expect(screen.getByTestId('public-gnb-login')).toBeVisible();
    expect(screen.getByTestId('public-gnb-level')).toBeVisible();
    expect(screen.queryByTestId('public-gnb-signup')).toBeNull();
    expect(screen.queryByTestId('public-gnb-entry')).toBeNull();
  });
});
