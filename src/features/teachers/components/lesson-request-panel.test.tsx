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
    expect(send).toHaveBeenCalledWith({
      teacherId: 9,
      message: '고2 수학 미적분이 어려워요',
      preferredTime: undefined,
    });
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
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<LessonRequestPanel />);
    fireEvent.click(await screen.findByTestId('lesson-request-cancel'));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith(7));
    expect(await screen.findByTestId('lesson-request-canceled')).toBeVisible();
    expect(screen.getByLabelText('신청 내용')).toBeVisible();
  });
  it('T-ELM-LT8 취소 확인을 거절하면 아무것도 보내지 않는다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([row({})]);
    const cancel = vi.spyOn(backendExtras, 'cancelLessonRequest');
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<LessonRequestPanel />);
    fireEvent.click(await screen.findByTestId('lesson-request-cancel'));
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
});
