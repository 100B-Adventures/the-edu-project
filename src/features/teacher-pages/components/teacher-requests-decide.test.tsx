import { AppSidebar } from '@/features/app-shell/components/app-sidebar';
import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TeacherRequestsPage } from './teacher-requests-page';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  answer: vi.fn(),
  week: vi.fn(),
}));

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [{ id: 7, name: '1:1 방' }],
  }),
}));
vi.mock('@/features/study-rooms/hooks/use-invitation-query', () => ({
  useInvitationQuery: () => ({ data: undefined, isPending: false }),
}));
vi.mock('@/features/study-rooms/hooks/use-toggle-invitation', () => ({
  useToggleInvitation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/mvp-h-slice3/api/backend-extras', () => ({
  backendExtras: {
    teacherLessonRequests: mocks.list,
    answerLessonRequest: mocks.answer,
    teacherWeekSummary: mocks.week,
  },
}));

const row = {
  id: 5,
  studentName: '서연',
  teacherName: '',
  message: '수학 개념이 막혀요',
  preferredTime: '평일 저녁',
  status: 'PENDING',
  declineReason: null,
  createdAt: '',
  grade: '',
  viaInvite: false,
};

describe('선생님 홈 1:1 신청 처리 (PRD 3.1.9 AC-88g)', () => {
  beforeEach(() => {
    mocks.list.mockResolvedValue([row]);
    mocks.answer.mockReset();
    mocks.week.mockResolvedValue(null);
  });

  it('T-G5-TUT-FE-3 펼친 신청 줄에 학생의 튜토리얼 진행 한 줄이 보이고, 끝낸 학생은 노트·회독 개수가 붙는다', async () => {
    mocks.list.mockResolvedValue([
      {
        ...row,
        tutorial: {
          phase: 'DONE',
          doneSteps: 7,
          totalSteps: 7,
          conceptNotes: 1,
          solutionNotes: 1,
          firstRounds: 1,
        },
      },
    ]);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('request-tutorial')).toHaveTextContent(
      '튜토리얼 끝 · 개념노트 1 · 풀이노트 1 · 1회독 1'
    );
  });

  it('T-G5-TUT-FE-4 서버가 튜토리얼 값을 안 주면 "튜토리얼 시작 전" 으로 보인다', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('request-tutorial')).toHaveTextContent(
      '튜토리얼 시작 전'
    );
  });

  it('T-G5-WEEK-FE-2 이번 주 한 줄에 서버가 준 처리 수·쓴 시간이 보이고, 못 받으면 대시', async () => {
    mocks.week.mockResolvedValue({
      processedRequests: 2,
      minutes: 40,
    });
    const { unmount } = renderWithProviders(<TeacherRequestsPage />);
    await waitFor(() =>
      expect(screen.getByTestId('week-processed')).toHaveTextContent('2')
    );
    expect(screen.queryByTestId('week-moderation')).toBeNull();
    expect(screen.getByTestId('week-minutes')).toHaveTextContent('약 40분');
    unmount();
    mocks.week.mockResolvedValue(null);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('week-processed')).toHaveTextContent('–');
    expect(screen.getByTestId('week-minutes')).toHaveTextContent('–');
  });

  it('T-TP-DEC-1 "지금 수업하는 학생인가요" 를 안 고르고 수락하면 저장하지 않고 고를 칸을 가리킨다', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '승인하고 방 열기' })
    );
    expect(screen.getByText(/먼저 골라 주세요/)).toBeVisible();
    expect(mocks.answer).not.toHaveBeenCalled();
  });

  it('T-TP-DEC-1b 예·아니요는 알약 라디오 한 쌍이고 고르면 aria-checked 가 바뀌며, 초대 코드 신청에는 태그가 붙는다', async () => {
    mocks.list.mockResolvedValue([{ ...row, viaInvite: true }]);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('request-invite-tag')).toHaveTextContent(
      '초대 코드'
    );
    const yes = screen.getByRole('radio', { name: '예, 수업 중' });
    const no = screen.getByRole('radio', { name: '아니요, 새 학생' });
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    expect(yes).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(no);
    expect(no).toHaveAttribute('aria-checked', 'true');
    expect(yes).toHaveAttribute('aria-checked', 'false');
  });

  it('T-TP-ROW-1 줄 오른쪽에 신청 시각·대기, 둘째 줄에 학년·요일, 펼치면 인용 상자와 48px 알약(시안 t-requests)', async () => {
    const at = new Date();
    at.setHours(20, 14, 0, 0);
    mocks.list.mockResolvedValue([
      { ...row, createdAt: at.toISOString(), grade: '고2', days: '화·금' },
    ]);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('request-time')).toHaveTextContent(
      '오늘 20:14대기'
    );
    expect(screen.getByText('고2 · 화·금')).toBeVisible();
    expect(screen.getByTestId('request-quote')).toHaveTextContent(
      '수학 개념이 막혀요'
    );
    expect(
      screen.getByRole('radio', { name: '예, 수업 중' }).className
    ).toContain('min-h-choice-pill-h!');
  });

  it('T-TP-ROW-2 거절: 신청 시각을 읽을 수 없으면 시각 없이 대기만 보인다', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('request-time')).toHaveTextContent(/^대기$/);
    expect(screen.getByText('평일 저녁')).toBeVisible();
  });

  it('T-TP-ROW-3 거절: 신청 시각 글자를 읽을 수 없으면 줄바꿈 없이 대기만 보인다', async () => {
    mocks.list.mockResolvedValue([{ ...row, createdAt: 'not-a-date' }]);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    const time = screen.getByTestId('request-time');
    expect(time).toHaveTextContent(/^대기$/);
    expect(time.querySelector('br')).toBeNull();
  });

  it('T-TP-DEC-1c 라디오는 Tab 으로 한 칸만 들어가고 방향키가 고르면서 옮긴다 (W3C Radio Group, 공용 RadioGroup)', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    const yes = screen.getByRole('radio', { name: '예, 수업 중' });
    const no = screen.getByRole('radio', { name: '아니요, 새 학생' });
    // 고르기 전: Tab 한 번에 첫 칸으로 들어간다
    const user = userEvent.setup();
    const group = screen.getByRole('radiogroup');
    for (let i = 0; i < 8 && !group.contains(document.activeElement); i += 1)
      await user.tab();
    expect(group.contains(document.activeElement)).toBe(true);
    // 어느 칸이 Tab 으로 들어오든, 그룹 안 Tab 정류장은 한 곳뿐이다
    expect(
      [yes, no].filter((item) => item.getAttribute('tabindex') === '0').length
    ).toBeLessThanOrEqual(1);
    // 방향키는 포커스를 옮기고(Radix 는 키를 누르고 있는 동안 선택도 따라가게 한다), 스페이스는 포커스된 칸을 고른다
    await user.keyboard('{ArrowRight}');
    expect(no).toHaveFocus();
    await user.keyboard(' ');
    expect(no).toHaveAttribute('aria-checked', 'true');
    expect(no).toHaveAttribute('tabindex', '0');
    expect(yes).toHaveAttribute('tabindex', '-1');
    await user.keyboard('{ArrowLeft}');
    expect(yes).toHaveFocus();
    await user.keyboard(' ');
    expect(yes).toHaveAttribute('aria-checked', 'true');
    expect(no).toHaveAttribute('aria-checked', 'false');
  });

  it('T-TP-DEC-1d 초대 코드 신청이 맨 위: 일반 신청이 더 최신이어도 초대 코드 신청이 앞, 같은 쪽 안에서는 서버 순서(최신순)', async () => {
    mocks.list.mockResolvedValue([
      { ...row, id: 9, studentName: '일반최신' },
      { ...row, id: 3, studentName: '초대코드', viaInvite: true },
      { ...row, id: 2, studentName: '일반옛' },
      { ...row, id: 1, studentName: '초대옛', viaInvite: true },
    ]);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('초대코드');
    const names = screen
      .getAllByTestId('teacher-request-row')
      .map((li) =>
        li.querySelector('b')?.textContent?.replace('초대 코드', '')
      );
    expect(names).toEqual(['초대코드', '초대옛', '일반최신', '일반옛']);
  });

  it('T-TP-DEC-2 예를 고르고 수락하면 existingStudent=true 로 저장하고 카드가 사라진다', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('radio', { name: '예, 수업 중' }));
    fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
    await waitFor(() =>
      expect(mocks.answer).toHaveBeenCalledWith(5, true, true, undefined)
    );
    await waitFor(() => expect(screen.queryByText('서연')).toBeNull());
  });

  it('T-G5-WEEK-FE-3 승인하면 이번 주 처리 수와 쓴 시간을 서버에서 다시 읽어 새로고침 없이 바뀐다', async () => {
    mocks.answer.mockResolvedValue('OK');
    mocks.week
      .mockResolvedValueOnce({ processedRequests: 1, minutes: 15 })
      .mockResolvedValue({ processedRequests: 2, minutes: 30 });
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    await waitFor(() =>
      expect(screen.getByTestId('week-processed')).toHaveTextContent('1')
    );
    fireEvent.click(screen.getByRole('radio', { name: '예, 수업 중' }));
    fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
    await waitFor(() =>
      expect(screen.getByTestId('week-processed')).toHaveTextContent('2')
    );
    expect(screen.getByTestId('week-minutes')).toHaveTextContent('약 30분');
  });

  it('T-TP-DEC-2b 승인하면 신청 줄이 사라지고 "스터디룸 가기" 가 그 방의 수업노트로 이어진다 (M73)', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('radio', { name: '예, 수업 중' }));
    fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
    const link = await screen.findByRole('link', { name: '스터디룸 가기' });
    expect(link).toHaveAttribute('href', '/study-rooms/7/lesson');
    expect(screen.getByTestId('teacher-requests-approved')).toHaveTextContent(
      '서연 학생의 1:1 스터디룸이 열렸어요'
    );
  });

  it('T-TP-DEC-3 저장에 실패하면 카드가 남고 다시 누르라고 알린다', async () => {
    mocks.answer.mockResolvedValue('FAILED');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('radio', { name: '아니요, 새 학생' }));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));
    fireEvent.click(screen.getByRole('button', { name: '일정이 안 맞아요' }));
    fireEvent.click(screen.getByRole('button', { name: '거절 보내기' }));
    expect(
      await screen.findByText('저장하지 못했어요. 다시 눌러 주세요')
    ).toBeVisible();
    expect(screen.getByText('서연')).toBeVisible();
  });

  it('T-TP-DEC-3b 승인 저장에 실패하면 시안 문구 "승인을 저장하지 못했어요. 다시 눌러 주세요" 를 보인다 (t-requests e2 오류 상태)', async () => {
    mocks.answer.mockResolvedValue('FAILED');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('radio', { name: '예, 수업 중' }));
    fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
    expect(
      await screen.findByText('승인을 저장하지 못했어요. 다시 눌러 주세요')
    ).toBeVisible();
    expect(screen.getByText('서연')).toBeVisible();
  });

  it('T-TP-DEC-4 줄을 누르면 접히고 다시 누르면 펴진다. 신청이 있으면 "새 1:1 신청이 없어요" 는 없다', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    const header = await screen.findByRole('button', { name: /서연/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByText('새 1:1 신청이 없어요')).toBeNull();
    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: '승인하고 방 열기' })
    ).toBeNull();
  });

  it('T-TP-DEC-5 거절은 사유를 골라 보내면 그 사유와 함께 저장한다', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('radio', { name: '아니요, 새 학생' }));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));
    fireEvent.click(screen.getByRole('button', { name: '지금 정원이 찼어요' }));
    fireEvent.click(screen.getByRole('button', { name: '거절 보내기' }));
    await waitFor(() =>
      expect(mocks.answer).toHaveBeenCalledWith(
        5,
        false,
        false,
        '지금 정원이 찼어요'
      )
    );
  });
});

describe('선생님 홈 메뉴 숫자와 신청 처리 (PRD 3.1.9 AC-88g, R30)', () => {
  it('T-TP-CNT-1 셸을 유지한 채 두 건을 승인하면 메뉴 배지가 2 에서 1, 0 으로 줄어든다', async () => {
    let remaining = [
      { ...row, id: 5, studentName: '서연' },
      { ...row, id: 6, studentName: '민준' },
    ];
    mocks.list.mockImplementation(async () => remaining);
    mocks.answer.mockImplementation(async (id: number) => {
      remaining = remaining.filter((item) => item.id !== id);
      return 'OK';
    });
    renderWithProviders(
      <>
        <AppSidebar
          role="ROLE_TEACHER"
          items={[
            {
              key: 'requests',
              label: '선생님 홈',
              href: '/dashboard/teacher/requests',
              icon: 'home' as const,
              match: /^\/dashboard\/teacher\/requests/,
            },
          ]}
          footer={{
            key: 'mypage',
            label: '마이페이지',
            href: '/mypage',
            icon: 'my' as const,
            match: /^\/mypage/,
          }}
        />
        <TeacherRequestsPage />
      </>
    );
    await waitFor(() =>
      expect(screen.getByTestId('sidebar-request-count')).toHaveTextContent('2')
    );
    for (const [name, left] of [
      ['서연', '1'],
      ['민준', null],
    ] as const) {
      await screen.findByText(name);
      fireEvent.click(screen.getByRole('radio', { name: '예, 수업 중' }));
      fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
      await waitFor(() => {
        if (left)
          expect(screen.getByTestId('sidebar-request-count')).toHaveTextContent(
            left
          );
        else expect(screen.queryByTestId('sidebar-request-count')).toBeNull();
      });
    }
  });
});
