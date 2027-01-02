import { StrictMode } from 'react';

import { lessonPathOf } from '@/features/invite/lib/lesson-path';
import { PublicTeacherInvite } from '@/features/teacher-invite/components/public-teacher-invite';
import { StudentTeacherInviteCard } from '@/features/teacher-invite/components/student-teacher-invite-card';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  issue: vi.fn(),
  state: vi.fn(),
  revoke: vi.fn(),
  snooze: vi.fn(),
  preview: vi.fn(),
  impression: vi.fn(),
  issueSuccess: vi.fn(),
  snoozeEvent: vi.fn(),
  rooms: vi.fn(),
}));

vi.mock('@/entities/teacher-invite', () => ({
  teacherInviteRepository: mocks,
}));

vi.mock('@/shared/lib/analytics', () => ({
  trackTeacherInviteBannerImpression: mocks.impression,
  trackTeacherInviteIssueSuccess: mocks.issueSuccess,
  trackTeacherInviteSnooze: mocks.snoozeEvent,
}));

vi.mock('@/features/study-rooms/hooks', () => ({
  useStudentStudyRoomsQuery: mocks.rooms,
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useOfficeSummaryQuery: () => ({ data: { teacherName: '박선생' } }),
}));

describe('MVP-G 선생님 초대 상호작용 계약', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  beforeEach(() => {
    mocks.rooms.mockReturnValue({
      data: [{ id: 701, name: '김학생 학습방' }],
      isSuccess: true,
    });
    mocks.state.mockResolvedValue({
      mode: 'VISIBLE',
      hiddenUntil: null,
      hiddenForever: false,
    });
  });

  test('TC-INV-001 학생이 초대 링크를 만들고 폐기한다', async () => {
    mocks.issue.mockResolvedValue({
      inviteUrl: 'https://d-edu.example/invite/token-82',
      expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    });
    mocks.revoke.mockResolvedValue(undefined);

    renderWithProviders(<StudentTeacherInviteCard />);
    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 만들기' })
    );

    expect(await screen.findByTestId('teacher-invite-url')).toHaveTextContent(
      'https://d-edu.example/invite/token-82'
    );
    fireEvent.click(screen.getByRole('button', { name: '링크 취소하기' }));
    await waitFor(() => expect(mocks.revoke).toHaveBeenCalledOnce());
    expect(
      await screen.findByRole('button', { name: '초대 링크 만들기' })
    ).toBeVisible();
    expect(mocks.issueSuccess).toHaveBeenCalledOnce();
  });

  test('TC-INV-008 학생이 영구 숨김을 선택하면 홈 카드를 닫는다', async () => {
    mocks.snooze.mockResolvedValue({
      mode: 'HIDDEN_FOREVER',
      hiddenUntil: null,
      hiddenForever: true,
    });
    renderWithProviders(<StudentTeacherInviteCard compact />);

    fireEvent.click(await screen.findByRole('button', { name: '괜찮아요' }));

    await waitFor(() => expect(mocks.snooze).toHaveBeenCalledWith('FOREVER'));
    await waitFor(() =>
      expect(screen.queryByTestId('student-teacher-invite-card')).toBeNull()
    );
    expect(mocks.impression).toHaveBeenCalledOnce();
    expect(mocks.snoozeEvent).toHaveBeenCalledWith('FOREVER');
    await waitFor(() => expect(mocks.state).toHaveBeenCalledTimes(2));
    expect(mocks.impression).toHaveBeenCalledOnce();
  });

  test('TC-AN-001 StrictMode 재실행에도 impression은 mount당 한 번만 전송한다', async () => {
    const view = renderWithProviders(
      <StrictMode>
        <StudentTeacherInviteCard compact />
      </StrictMode>
    );

    expect(
      await screen.findByTestId('student-teacher-invite-card')
    ).toBeVisible();
    view.rerender(
      <StrictMode>
        <StudentTeacherInviteCard compact />
      </StrictMode>
    );
    await waitFor(() => expect(mocks.impression).toHaveBeenCalledOnce());
  });

  test('TC-AN-001 발행 실패에는 issue success event를 보내지 않는다', async () => {
    mocks.issue.mockRejectedValue(new Error('issue failed'));
    renderWithProviders(<StudentTeacherInviteCard />);

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 만들기' })
    );

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(mocks.issueSuccess).not.toHaveBeenCalled();
  });

  test('TC-INV-019 새로고침 뒤 저장된 유예 상태면 홈 카드를 다시 노출하지 않는다', async () => {
    mocks.state.mockResolvedValue({
      mode: 'SNOOZED',
      hiddenUntil: '2026-09-01T00:00:00',
      hiddenForever: false,
    });

    renderWithProviders(<StudentTeacherInviteCard compact />);

    await waitFor(() => expect(mocks.state).toHaveBeenCalledOnce());
    expect(screen.queryByTestId('student-teacher-invite-card')).toBeNull();
    expect(mocks.impression).not.toHaveBeenCalled();
  });

  test('TC-INV-020 연결 완료 학생이 직접 경로를 열어도 발행 버튼 대신 완료 상태를 본다', async () => {
    mocks.state.mockResolvedValue({
      mode: 'CONNECTED',
      hiddenUntil: null,
      hiddenForever: false,
    });

    renderWithProviders(<StudentTeacherInviteCard />);

    expect(
      await screen.findByTestId('student-teacher-invite-connected')
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '초대 링크 만들기' })
    ).toBeNull();
    expect(screen.getByText('박선생 선생님')).toBeVisible();
    expect(screen.getByText('김학생 학습방')).toBeVisible();
    expect(screen.getByRole('link', { name: '수업 열기' })).toHaveAttribute(
      'href',
      lessonPathOf(701)
    );
  });

  test('TC-INV-020 연결 상태 조회 중에는 직접 경로에서도 발행 CTA를 노출하지 않는다', () => {
    mocks.state.mockReturnValue(new Promise(() => undefined));

    renderWithProviders(<StudentTeacherInviteCard />);

    expect(screen.getByTestId('student-teacher-invite-loading')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '초대 링크 만들기' })
    ).toBeNull();
  });

  test('TC-INV-009 사용할 수 없는 토큰은 수락 길을 노출하지 않는다', async () => {
    mocks.preview.mockRejectedValue({
      isAxiosError: true,
      response: { data: { code: 'TEACHER_INVITE_NOT_FOUND' } },
    });

    renderWithProviders(<PublicTeacherInvite token="token-missing" />);

    expect(await screen.findByText('쓸 수 없는 링크예요')).toBeVisible();
    expect(
      screen.queryByRole('link', { name: '카카오로 계속하기' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: '수락하기' })).toBeNull();
  });

  test.each([
    [
      'TEACHER_INVITE_EXPIRED',
      '초대 링크가 만료됐어요',
      '링크는 14일 동안 쓸 수 있어요. 학생에게 새 링크를 받아 주세요.',
      '오독공 홈으로',
      '/',
    ],
    [
      'TEACHER_INVITE_REVOKED',
      '학생이 이 링크를 취소했어요',
      '학생에게 새 링크를 받아 주세요.',
      '오독공 홈으로',
      '/',
    ],
    [
      'TEACHER_INVITE_ALREADY_USED',
      '이미 사용한 초대 링크예요',
      '내가 수락했다면 로그인하고 학생 현황에서 볼 수 있어요.',
      '로그인하기',
      '/login',
    ],
  ])(
    'TC-INV-010 %s 410은 전용 제목과 다음 행동을 보존한다',
    async (code, title, message, action, href) => {
      mocks.preview.mockRejectedValue({
        isAxiosError: true,
        response: { data: { code, message } },
      });

      renderWithProviders(<PublicTeacherInvite token={`token-${code}`} />);

      expect(await screen.findByRole('heading', { name: title })).toBeVisible();
      expect(screen.getByText(message)).toBeVisible();
      expect(screen.getByRole('link', { name: action })).toHaveAttribute(
        'href',
        href
      );
    }
  );
});
