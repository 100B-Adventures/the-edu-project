import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { server } from '@/mocks/node';
import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { TeacherProfilePage } from './teacher-profile-page';
import { TeacherRequestsPage } from './teacher-requests-page';

describe('선생님 신규 화면 (3.1.9 t-requests·t-profile)', () => {
  beforeEach(() => {
    // 프로필 사진 조회가 처리기 없이 새어 나가 AggregateError 를 내지 않게 한다.
    server.use(
      http.get('*/teacher/dashboard/study-rooms', () =>
        HttpResponse.json({ data: [] })
      ),
      http.get('*/teacher/lesson-requests', () =>
        HttpResponse.json({ data: [] })
      ),
      http.get('*/members/profile-image', () =>
        HttpResponse.json({
          data: { imageUrl: '', expiresAt: '2099-01-01T00:00:00Z' },
        })
      )
    );
  });

  it('T-TP-1 1:1 신청 화면은 API 가 없어 가짜 카드 없이 0건 문구를 보인다', () => {
    renderWithProviders(<TeacherRequestsPage />);
    expect(screen.getByTestId('teacher-requests-copy')).toBeTruthy();
    expect(screen.getByTestId('teacher-requests-count').textContent).toBe('0');
    expect(
      screen.getByTestId('teacher-requests-summary').textContent
    ).toContain('1:1 신청 처리');
    expect(screen.getByTestId('teacher-requests-shortcuts')).toBeTruthy();
    expect(screen.getByText('새 1:1 신청이 없어요')).toBeTruthy();
    expect(screen.getByRole('link', { name: /학생 현황/ })).toBeTruthy();
  });

  it('T-TP-2 프로필 화면은 이름 없이도 열리고 수정 링크가 마이페이지로 간다', () => {
    renderWithProviders(<TeacherProfilePage />);
    expect(screen.getByText('내 프로필')).toBeTruthy();
    // 시안 t-profile: 위 소개 카드 + 밑줄 탭 + 오른쪽 '학생에게 보이는 프로필'(R34)
    expect(screen.getByTestId('teacher-profile-hero')).toBeTruthy();
    expect(screen.getByTestId('teacher-profile-actions')).toBeTruthy();
    expect(screen.getByRole('tab', { name: '수업 안내' }).className).toContain(
      'border-b-2'
    );
    expect(screen.getByRole('link', { name: '프로필 정보 수정' })).toBeTruthy();
  });

  it('T-TP-3 선생님 사이드바에 내 프로필과 선생님 홈(1:1 신청) 줄이 있고 거절해야 할 경로는 눌리지 않는다', () => {
    const nav = buildShellNav({
      role: 'ROLE_TEACHER',
      roomId: 760,
      sliceOneEnabled: true,
    });
    const profile = nav.sidebar.find((i) => i.key === 'profile')!;
    const requests = nav.sidebar.find((i) => i.key === 'requests')!;
    expect(profile.match.test('/dashboard/teacher/profile')).toBe(true);
    expect(requests.match.test('/dashboard/teacher/requests')).toBe(true);
    expect(profile.match.test('/dashboard/teacher/requests')).toBe(false);
  });
});
