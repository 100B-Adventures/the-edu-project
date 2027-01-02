import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { server } from '@/mocks/node';
import { useMemberStore } from '@/store';
import { renderWithProviders } from '@/tests/utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TeacherProfilePage } from './teacher-profile-page';
import { TeacherRequestsPage } from './teacher-requests-page';

describe('선생님 신규 화면 (3.1.9 t-requests·t-profile)', () => {
  beforeEach(() => {
    useMemberStore.getState().clearMember();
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
      ),
      // 아래 두 조회가 실제 주소로 새면 연결 실패를 기다리는 동안 시험이 흔들린다.
      http.get('*/teacher/lesson-requests/week-summary', () =>
        HttpResponse.json({ data: null }, { status: 404 })
      ),
      http.get('*/public/teachers/17/report', () =>
        HttpResponse.json({ data: null }, { status: 404 })
      )
    );
  });

  afterEach(() => useMemberStore.getState().clearMember());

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

  it('T-TP-2 프로필 화면은 이름 없이도 열리고 수정 링크가 마이페이지로 간다', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <TeacherProfilePage />
      </QueryClientProvider>
    );
    expect(screen.getByText('내 프로필')).toBeTruthy();
    // 시안 t-profile: 위 소개 카드 + 밑줄 탭 + 오른쪽 '학생에게 보이는 프로필'(R34)
    const hero = screen.getByTestId('teacher-profile-hero');
    expect(hero).toBeTruthy();
    expect(screen.getByTestId('teacher-profile-actions')).toBeTruthy();
    expect(screen.getByRole('tab', { name: '수업 안내' }).className).toContain(
      'border-b-2'
    );
    expect(screen.getByRole('link', { name: '프로필 정보 수정' })).toBeTruthy();
    expect(hero).toContainElement(screen.getByTestId('teacher-profile-facts'));
    // T-379-TP 시안 t-profile.html .grid: 탭 줄과 본문 사이 24px.
    expect(screen.getByTestId('teacher-profile-tabs')).toHaveClass('gap-6');
    expect(screen.getAllByText('확인 전')).toHaveLength(4);
    expect(screen.queryByText(/12년|300명\+|50명\+/)).toBeNull();
    expect(screen.getByText('공개 프로필 · 1:1 신청 받는 중')).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        name: '수학을 다시 생각하게 만드는 수업',
      })
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: '검증된 정보' })).toBeTruthy();
    expect(screen.queryByText('1:1 수업 안내')).toBeNull();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    unmount();
    queryClient.clear();
  });

  it('T-TP-4 확인된 활동 지표는 공개 프로필 API 값만 네 칸에 표시하고 후기 수는 거절한다', async () => {
    useMemberStore.getState().setMember({
      id: 17,
      email: 'teacher@example.com',
      name: '르네T',
      role: 'ROLE_TEACHER',
    });
    server.use(
      http.get('*/public/teachers/17/report', () =>
        HttpResponse.json({
          status: 200,
          message: '성공',
          data: {
            studyRoomCount: 2,
            teachingNoteCount: 31,
            studentCount: 8,
            qnaCount: 14,
            reviewCount: 99,
          },
        })
      )
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <TeacherProfilePage />
      </QueryClientProvider>
    );

    const facts = screen.getByTestId('teacher-profile-facts');
    await waitFor(() =>
      expect(facts).toHaveTextContent('운영 중인 스터디룸2개')
    );
    expect(facts).toHaveTextContent('만든 수업노트31개');
    expect(facts).toHaveTextContent('함께한 학생8명');
    expect(facts).toHaveTextContent('답한 질문14개');
    expect(facts).not.toHaveTextContent('99');
    expect(screen.getByText('화상 수업 가능')).toBeTruthy();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    unmount();
    queryClient.clear();
  });

  it('T-TP-5 M76 학생 화면 미리보기는 lesson.teacher(/teachers/rene-t)로 가고 옛 /profile/teacher/<id> 로 가지 않는다', async () => {
    useMemberStore.getState().setMember({
      id: 17,
      email: 'teacher@example.com',
      name: '르네T',
      role: 'ROLE_TEACHER',
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <TeacherProfilePage />
      </QueryClientProvider>
    );
    const link = screen.getByRole('link', { name: '학생 화면 미리보기' });
    expect(link).toHaveAttribute('href', '/teachers/rene-t');
    expect(link.getAttribute('href')).not.toContain('/profile/teacher/');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    unmount();
    queryClient.clear();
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
