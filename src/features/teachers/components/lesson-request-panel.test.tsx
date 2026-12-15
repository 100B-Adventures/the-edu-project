import { shellRepository } from '@/entities/shell';
import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LessonRequestPanel,
  lessonRequestNotice,
} from './lesson-request-panel';

describe('1:1 수업 신청서(3.1.9 lesson-teacher.html sheetC·대기)', () => {
  beforeEach(() => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([]);
    vi.spyOn(backendExtras, 'lessonIntakeAccepting').mockResolvedValue(true);
  });
  it('T-ELM-LT3 선생님이 승인한 신청이면 대기 카드 대신 스터디룸 가기가 보인다 (M92)', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      {
        id: 3,
        studentName: '',
        teacherName: '김쌤',
        message: '',
        preferredTime: null,
        status: 'ACCEPTED',
        declineReason: null,
      },
    ]);
    vi.spyOn(shellRepository, 'getTrack').mockResolvedValue({
      track: 'ONE',
      primaryStudyRoomId: 799,
    } as Awaited<ReturnType<typeof shellRepository.getTrack>>);
    render(<LessonRequestPanel />);
    const link = await screen.findByRole('link', { name: '스터디룸 가기' });
    expect(link).toHaveAttribute('href', '/study-rooms/799/lesson');
    expect(screen.queryByTestId('lesson-request-waiting')).toBeNull();
  });
  it('T-ELM-LT2 보내면 승인 대기로 바뀌고 신청 내용을 서버에 넘긴다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    const button = screen.getByRole('button', { name: '신청서 보내기' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('신청 내용'), {
      target: { value: '고2 수학 미적분이 어려워요' },
    });
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByTestId('lesson-request-waiting')).toHaveTextContent(
        '확인 대기'
      )
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        teacherId: 9,
        message: '고2 수학 미적분이 어려워요',
        preferredTime: undefined,
      })
    );
  });
  it('T-LT-Q1 신청서는 두 갈래(지금 수업 중·새 상담)를 고르고, 고른 갈래의 칸과 값을 서버에 넘긴다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    expect(screen.queryByLabelText('초대 코드')).toBeNull();
    fireEvent.click(screen.getByTestId('lesson-track-CURRENT_STUDENT'));
    fireEvent.change(screen.getByLabelText('선생님께 받은 초대 코드'), {
      target: { value: '4K9Q2X' },
    });
    fireEvent.change(screen.getByLabelText('학년'), {
      target: { value: '고2' },
    });
    fireEvent.change(screen.getByLabelText('신청 내용'), {
      target: { value: '수업 이어서 받고 싶어요' },
    });
    fireEvent.click(screen.getByRole('button', { name: '신청서 보내기' }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          track: 'CURRENT_STUDENT',
          grade: '고2',
          inviteCode: '4K9Q2X',
          goal: undefined,
        })
      )
    );
  });
  it('T-LT-Q4 선생님이 새 수업을 받지 않으면 신청서 대신 "지금은 새 수업을 받지 않아요" 가 보인다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    vi.spyOn(backendExtras, 'lessonIntakeAccepting').mockResolvedValue(false);
    render(<LessonRequestPanel />);
    await waitFor(() =>
      expect(screen.getByTestId('lesson-intake-closed')).toHaveTextContent(
        '지금은 새 수업을 받지 않아요'
      )
    );
    expect(screen.queryByRole('button', { name: '신청서 보내기' })).toBeNull();
  });
  it('T-ELM-LT2 거절: 중복·로그인·실패마다 이유 문구가 보인다', () => {
    expect(lessonRequestNotice('ALREADY_PENDING')).toContain('이미 보낸 신청');
    expect(lessonRequestNotice('LOGIN')).toContain('로그인');
    expect(lessonRequestNotice('FAILED')).toContain('보내지 못했어요');
    expect(lessonRequestNotice(null)).toBeNull();
  });
  const row = (status: string) => ({
    id: 1,
    studentName: '',
    teacherName: '르네T',
    message: '안녕하세요',
    preferredTime: null,
    status,
    declineReason: null,
  });
  it('T-ELM-LT3 이미 보낸 신청이 대기 중이면 처음부터 확인 대기 화면이다(시안 waitA)', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row('PENDING'),
    ]);
    render(<LessonRequestPanel />);
    expect(await screen.findByText('신청을 보냈어요')).toBeVisible();
    expect(screen.getByText('선생님이 확인하면 이 방이 열려요.')).toBeVisible();
    expect(screen.queryByRole('button', { name: '신청서 보내기' })).toBeNull();
  });
  it('T-ELM-LT4 거절된 신청은 받아들여지지 않았다는 화면을 보인다(시안 decl)', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row('DECLINED'),
    ]);
    render(<LessonRequestPanel />);
    expect(
      await screen.findByText('신청이 받아들여지지 않았어요')
    ).toBeVisible();
  });
  it('T-ELM-LT5 취소된 신청은 새 신청서를 다시 쓸 수 있다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row('CANCELED'),
    ]);
    render(<LessonRequestPanel />);
    expect(
      await screen.findByRole('button', { name: '신청서 보내기' })
    ).toBeVisible();
  });
});

describe('1:1 신청 선생님 식별', () => {
  it('T-ELM-LT6 선생님을 못 찾으면 요청을 보내지 않고 원인을 화면에 알린다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([]);
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(null);
    const send = vi.spyOn(backendExtras, 'sendLessonRequest');
    render(<LessonRequestPanel />);
    fireEvent.change(screen.getByLabelText('신청 내용'), {
      target: { value: '수학이 어려워요' },
    });
    fireEvent.click(screen.getByRole('button', { name: '신청서 보내기' }));
    await waitFor(() =>
      expect(screen.getByText(/선생님을 찾지 못했어요/)).toBeInTheDocument()
    );
    expect(send).not.toHaveBeenCalled();
  });
});

describe('1:1 신청 취소·거절 사유(시안 lesson-teacher.html wait·decl)', () => {
  const row = (extra: Record<string, unknown>) => ({
    id: 7,
    studentName: '',
    teacherName: '조성진',
    message: '수학이 어려워요',
    preferredTime: null,
    status: 'PENDING',
    declineReason: null,
    ...extra,
  });
  it('T-ELM-LT7 대기 중 "신청 취소"를 확인하면 취소 요청을 보내고 신청 전 화면으로 돌아간다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([row({})]);
    const cancel = vi
      .spyOn(backendExtras, 'cancelLessonRequest')
      .mockResolvedValue('CANCELED');
    render(<LessonRequestPanel />);
    fireEvent.click(await screen.findByTestId('lesson-request-cancel'));
    fireEvent.click(screen.getByTestId('lesson-request-cancel-yes'));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith(7));
    expect(await screen.findByTestId('lesson-request-canceled')).toBeVisible();
    expect(screen.getByLabelText('신청 내용')).toBeVisible();
  });
  it('T-ELM-LT8 취소 확인을 거절하면 아무것도 보내지 않는다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([row({})]);
    const cancel = vi.spyOn(backendExtras, 'cancelLessonRequest');
    render(<LessonRequestPanel />);
    fireEvent.click(await screen.findByTestId('lesson-request-cancel'));
    fireEvent.click(screen.getByTestId('lesson-request-cancel-no'));
    expect(cancel).not.toHaveBeenCalled();
    expect(screen.getByTestId('lesson-request-waiting')).toBeVisible();
  });
  it('T-ELM-LT9 거절된 신청은 선생님이 남긴 사유를 보여 준다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row({ status: 'DECLINED', declineReason: '지금 정원이 찼어요' }),
    ]);
    render(<LessonRequestPanel />);
    expect(
      await screen.findByTestId('lesson-request-decline-reason')
    ).toHaveTextContent('지금 정원이 찼어요');
  });
  it('T-ELM-LT10 거절된 학생에게 막다른 길이 없다: 다른 선생님 보기·홈으로와 내 노트가 그대로라는 안내 (PRD AC-64l·88e)', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row({ status: 'DECLINED' }),
    ]);
    render(<LessonRequestPanel />);
    expect(
      await screen.findByTestId('lesson-request-declined-other')
    ).toHaveAttribute('href', '/list/teachers');
    expect(screen.getByRole('link', { name: '홈으로' })).toHaveAttribute(
      'href',
      '/'
    );
    expect(
      screen.getByTestId('lesson-request-declined-note')
    ).toHaveTextContent('그대로 내 노트에 있어요');
  });
});
