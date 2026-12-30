import { shellRepository } from '@/entities/shell';
import { repository as studentRepository } from '@/entities/student';
import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { useMemberStore } from '@/store';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  EMPTY_INQUIRY,
  INQUIRY_LIMITS,
  inquiryFields,
  inquirySummary,
} from './lesson-inquiry-card';
import {
  GRADES,
  SERVER_LIMITS,
  WEEKDAYS,
  gradeForServer,
  gradeFromSignup,
} from './lesson-request-fields';
import {
  LessonRequestPanel,
  lessonRequestNotice,
} from './lesson-request-panel';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/features/tutorial/hooks/use-tutorial', () => ({
  useTutorialView: () => ({ data: undefined }),
}));

describe('1:1 수업 신청서(3.1.9 lesson-teacher.html sheetC·대기)', () => {
  beforeEach(() => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([]);
    vi.spyOn(backendExtras, 'lessonIntakeAccepting').mockResolvedValue(true);
  });
  it('T-ELM-LT9 선생님 미리보기는 학생 전용 조회를 보내지 않는다', async () => {
    useMemberStore.setState({ member: { role: 'ROLE_TEACHER' } as never });
    const mine = vi
      .spyOn(backendExtras, 'myLessonRequests')
      .mockResolvedValue([]);
    const basic = vi.spyOn(studentRepository.mypage.basicInfo, 'getBasicInfo');
    mine.mockClear();
    basic.mockClear();
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    render(<LessonRequestPanel />);
    await screen.findByTestId('lesson-request-teacher-note');
    expect(mine).not.toHaveBeenCalled();
    expect(basic).not.toHaveBeenCalled();
    useMemberStore.setState({ member: null });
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
        createdAt: '',
        grade: '',
        viaInvite: false,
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
  it('T-379-LT-1 신청서 제목은 390 에서 24px 이다(시안 lesson-teacher.html .lw h1)', () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    render(<LessonRequestPanel />);
    expect(screen.getByRole('heading', { name: '1:1 수업 신청' })).toHaveClass(
      'max-shell:text-2xl'
    );
  });
  it('T-ELM-LT2 보내면 승인 대기로 바뀌고 신청 내용을 서버에 넘긴다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    const button = screen.getByRole('button', { name: '이 선생님께 신청' });
    // 학년은 필수라 고를 때까지 막혀 있다. 한 줄은 선택이다.
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '고2' }));
    expect(button).toBeEnabled();
    fireEvent.change(screen.getByLabelText('선생님께 한 줄'), {
      target: { value: '고2 수학 미적분이 어려워요' },
    });
    fireEvent.click(screen.getByRole('button', { name: '화' }));
    fireEvent.click(screen.getByRole('button', { name: '금' }));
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
        preferredTime: '화 · 금',
        grade: '고2',
      })
    );
  });
  it('T-LT-Q5 한 줄을 비워도 학년으로 채워 서버에 보낸다(서버는 빈 메시지를 400 으로 거절)', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    fireEvent.click(screen.getByRole('button', { name: '고2' }));
    fireEvent.click(screen.getByRole('button', { name: '이 선생님께 신청' }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({ message: '고2 학생이 1:1 수업을 신청해요' })
      )
    );
  });
  it('T-ELM-LT11 가입 학년으로 학년 칸을 채우고 값이 없으면 비워 둔다(학교 밖 포함)', () => {
    expect(gradeFromSignup('HIGH', 1)).toBe('고1');
    expect(gradeFromSignup('HIGH', 3)).toBe('고3');
    expect(gradeFromSignup('OTHER', null)).toContain('학교에 다니지 않아요');
    expect(gradeFromSignup('MIDDLE', 2)).toBe('');
    expect(gradeFromSignup(null, null)).toBe('');
  });
  it('T-ELM-LT12 가입 학년을 못 읽으면 아무것도 고르지 않고 학년을 고를 때까지 신청 단추가 막힌다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    render(<LessonRequestPanel />);
    const send = await screen.findByTestId('lesson-request-send');
    expect(send).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '고1' }));
    expect(send).toBeEnabled();
  });
  it('T-ELM-LT13 학교 밖 학생이 제출하면 서버에 8자 이하 값("학교 밖")을 보낸다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    fireEvent.click(
      screen.getByRole('button', { name: /학교에 다니지 않아요/ })
    );
    fireEvent.click(screen.getByRole('button', { name: '이 선생님께 신청' }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    const body = send.mock.calls[0]?.[0];
    expect(body?.grade).toBe('학교 밖');
    expect((body?.grade ?? '').length).toBeLessThanOrEqual(SERVER_LIMITS.grade);
    expect(body?.message).toContain('학교 밖 학생');
  });
  it('T-ELM-LT14 고르는 값(학년·갈래·요일)의 전송값이 서버 길이 한도를 넘지 않는다', () => {
    for (const grade of GRADES) {
      expect(gradeForServer(grade).length).toBeLessThanOrEqual(
        SERVER_LIMITS.grade
      );
    }
    for (const track of ['CURRENT_STUDENT', 'NEW_CONSULT']) {
      expect(track.length).toBeLessThanOrEqual(SERVER_LIMITS.track);
    }
    expect(WEEKDAYS.join(' · ').length).toBeLessThanOrEqual(
      SERVER_LIMITS.preferredTime
    );
  });
  it('T-LT-Q1 신청서는 두 갈래(지금 수업 중·새 상담)를 고르고, 고른 갈래의 칸과 값을 서버에 넘긴다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    expect(screen.queryByLabelText('바라는 점')).toBeNull();
    fireEvent.click(screen.getByTestId('lesson-track-CURRENT_STUDENT'));
    fireEvent.change(screen.getByLabelText('초대 코드'), {
      target: { value: '4K9Q2X' },
    });
    fireEvent.click(screen.getByRole('button', { name: '고2' }));
    fireEvent.change(screen.getByLabelText('선생님께 한 줄'), {
      target: { value: '수업 이어서 받고 싶어요' },
    });
    fireEvent.click(screen.getByRole('button', { name: '이 선생님께 신청' }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          track: 'CURRENT_STUDENT',
          grade: '고2',
          inviteCode: '4K9Q2X',
        })
      )
    );
    // 지금 수업 중 갈래는 상담 신청서 칸을 보내지 않는다.
    const body = send.mock.calls[0]?.[0];
    expect(body?.goal).toBeUndefined();
    expect(body?.score).toBeUndefined();
    expect(body?.blocked).toBeUndefined();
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
    expect(
      screen.queryByRole('button', { name: '이 선생님께 신청' })
    ).toBeNull();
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
    createdAt: '',
    grade: '',
    viaInvite: false,
  });
  it('T-ELM-LT3 이미 보낸 신청이 대기 중이면 처음부터 확인 대기 화면이다(시안 waitA)', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row('PENDING'),
    ]);
    render(<LessonRequestPanel />);
    expect(await screen.findByText('신청을 보냈어요')).toBeVisible();
    expect(screen.getByText('선생님이 확인하면 이 방이 열려요.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '이 선생님께 신청' })
    ).toBeNull();
  });
  it('T-ELM-LT3b 하루 신청이 많아 지연 표시가 온 신청은 대기 화면에 "오늘 신청이 많아" 한 줄이 보인다(AC-64n)', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      { ...row('PENDING'), delayed: true },
    ]);
    render(<LessonRequestPanel />);
    expect(
      await screen.findByText('오늘 신청이 많아 선생님 확인이 늦어질 수 있어요')
    ).toBeVisible();
  });
  it('T-ELM-LT3c 거절: 지연 표시가 없으면 그 한 줄은 없다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row('PENDING'),
    ]);
    render(<LessonRequestPanel />);
    await screen.findByText('신청을 보냈어요');
    expect(screen.queryByTestId('lesson-request-busy')).toBeNull();
  });
  it('T-ELM-LT3d 초대 코드가 틀리면 "맞는 코드가 없어요", 잠기면 "잠시 뒤 다시"를 보인다(AC-64m)', () => {
    expect(lessonRequestNotice('CODE_INVALID')).toContain('맞는 코드가 없어요');
    expect(lessonRequestNotice('CODE_INVALID')).toContain('코드 없이도 신청');
    expect(lessonRequestNotice('CODE_LOCKED')).toContain('잠시 뒤 다시');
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
      await screen.findByRole('button', { name: '이 선생님께 신청' })
    ).toBeVisible();
  });
  it('T-LT-Q6 "새 수업을 상담하고 싶어요" 를 누르면 상담 신청서가 열리고 칸마다 서버 칸에 나눠 담아 보낸다(시안 inquiry)', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    fireEvent.click(screen.getByTestId('lesson-track-NEW_CONSULT'));
    expect(screen.getByTestId('lesson-inquiry-card')).toBeVisible();
    // 신청서에는 선생님 카드·초대 코드·고정 신청 막대가 없다(시안 bar 숨김).
    expect(screen.queryByTestId('lesson-teacher-card')).toBeNull();
    expect(screen.queryByLabelText('초대 코드')).toBeNull();
    expect(screen.queryByTestId('lesson-request-bar')).toBeNull();
    const button = screen.getByRole('button', { name: '상담 신청서 보내기' });
    // 학년은 필수라 고를 때까지 막힌다.
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('학년'), {
      target: { value: '고2' },
    });
    expect(button).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: '학부모' }));
    fireEvent.change(screen.getByLabelText('최근 수학 성적과 목표'), {
      target: { value: '4등급 · 다음 모의고사 2등급' },
    });
    fireEvent.click(screen.getByRole('button', { name: '수능 대비' }));
    fireEvent.click(screen.getByRole('button', { name: '문제 풀이' }));
    fireEvent.change(screen.getByLabelText('지금 가장 막힌 것'), {
      target: { value: '어떤 개념을 써야 할지 모르겠어요' },
    });
    fireEvent.change(screen.getByLabelText('가능한 요일과 시간'), {
      target: { value: '화·금 오후 7시 이후' },
    });
    fireEvent.click(button);
    await waitFor(() => expect(send).toHaveBeenCalled());
    const body = send.mock.calls[0]?.[0];
    // FDD NB-16: 칸마다 따로 보내고 message 는 요약만 둔다(칸 값을 합쳐 넣지 않는다).
    expect(body).toMatchObject({
      track: 'NEW_CONSULT',
      grade: '고2',
      applicant: 'PARENT',
      score: '4등급 · 다음 모의고사 2등급',
      wanted: '수능 대비 · 문제 풀이',
      blocked: '어떤 개념을 써야 할지 모르겠어요',
      days: '화·금 오후 7시 이후',
      preferredTime: '화·금 오후 7시 이후',
      inviteCode: undefined,
    });
    expect(body?.goal).toBeUndefined();
    expect(body?.message).toBe('고2 학부모 상담 신청 · 수능 대비, 문제 풀이');
    expect(body?.message).not.toContain('어떤 개념을');
    expect(body?.message).not.toContain('4등급');
  });
  it('T-LT-Q6b 서버 칸 한도(score 40·blocked 200·days 40·wanted 120)를 넘기지 않는다', async () => {
    const draft = {
      ...EMPTY_INQUIRY,
      score: 's'.repeat(90),
      stuck: 'b'.repeat(400),
      when: 'd'.repeat(90),
      wanted: ['수능 대비', '내신 대비', '개념 정리', '문제 풀이', '학습 습관'],
    };
    const f = inquiryFields(draft);
    expect(f.score?.length).toBe(INQUIRY_LIMITS.score);
    expect(f.blocked?.length).toBe(INQUIRY_LIMITS.blocked);
    expect(f.days?.length).toBe(INQUIRY_LIMITS.days);
    expect((f.wanted ?? '').length).toBeLessThanOrEqual(INQUIRY_LIMITS.wanted);
    expect(inquirySummary(draft, '고2').length).toBeLessThanOrEqual(
      SERVER_LIMITS.message
    );
  });
  it('T-LT-Q7 상담 신청서를 비워 보내도 서버가 거절하지 않게 학년 한 줄로 채운다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    fireEvent.click(screen.getByTestId('lesson-track-NEW_CONSULT'));
    fireEvent.change(screen.getByLabelText('학년'), {
      target: { value: '고3' },
    });
    fireEvent.click(screen.getByRole('button', { name: '상담 신청서 보내기' }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '고3 학생이 새 수업을 상담하고 싶어요',
          score: undefined,
          wanted: undefined,
          blocked: undefined,
          days: undefined,
          preferredTime: undefined,
        })
      )
    );
  });
});

describe('1:1 신청 선생님 식별', () => {
  it('T-ELM-LT6 선생님을 못 찾으면 요청을 보내지 않고 원인을 화면에 알린다', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([]);
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(null);
    const send = vi.spyOn(backendExtras, 'sendLessonRequest');
    render(<LessonRequestPanel />);
    fireEvent.change(screen.getByLabelText('선생님께 한 줄'), {
      target: { value: '수학이 어려워요' },
    });
    fireEvent.click(screen.getByRole('button', { name: '고2' }));
    fireEvent.click(screen.getByRole('button', { name: '이 선생님께 신청' }));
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
    createdAt: '',
    grade: '',
    viaInvite: false,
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
    expect(screen.getByLabelText('선생님께 한 줄')).toBeVisible();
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
    // PRD AC-88e: 기타(OTHER)는 사유 없이 거절만 알린다. 사유 라벨·문장이 없어야 한다.
    expect(screen.queryByTestId('lesson-request-decline-reason')).toBeNull();
    expect(screen.queryByText('선생님이 남긴 사유')).toBeNull();
  });
  it('T-LT-Q8 거절 화면은 선생님 사진·이름이 든 카드 안에 사유·홈으로를 둔다(시안 decl)', async () => {
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([
      row({ status: 'DECLINED', declineReason: '일정이 안 맞아요' }),
    ]);
    render(<LessonRequestPanel />);
    const card = await screen.findByTestId('lesson-request-declined-card');
    expect(card.querySelector('img')).not.toBeNull();
    expect(card).toHaveTextContent('선생님이 남긴 사유');
    expect(card).toHaveTextContent('일정이 안 맞아요');
    expect(card.querySelector('a[href="/"]')).not.toBeNull();
  });

  describe('T-ELM-LT9 선생님 계정이 1:1 신청서를 미리 볼 때 (M76, 보내기만 막는다)', () => {
    const asMember = (role: 'ROLE_TEACHER' | 'ROLE_STUDENT' | null) =>
      useMemberStore
        .getState()
        .setMember(
          role ? { id: 17, email: 'a@example.com', name: '이름', role } : null
        );
    beforeEach(() => {
      vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    });
    afterEach(() => asMember(null));

    it('선생님은 신청서가 그대로 보이고 보내기 단추가 꺼지며 요청이 0건이다', async () => {
      asMember('ROLE_TEACHER');
      const send = vi
        .spyOn(backendExtras, 'sendLessonRequest')
        .mockResolvedValue('SENT');
      render(<LessonRequestPanel />);
      fireEvent.click(screen.getByRole('button', { name: '고2' }));
      const button = screen.getByRole('button', { name: '이 선생님께 신청' });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(send).not.toHaveBeenCalled();
      expect(
        screen.getByTestId('lesson-request-teacher-note')
      ).toHaveTextContent(
        '학생에게 보이는 화면이에요. 선생님 계정으로는 신청을 보낼 수 없어요.'
      );
    });
    it('학생은 안내 없이 학년을 고르면 기존처럼 전송된다', async () => {
      asMember('ROLE_STUDENT');
      const send = vi
        .spyOn(backendExtras, 'sendLessonRequest')
        .mockResolvedValue('SENT');
      render(<LessonRequestPanel />);
      fireEvent.click(screen.getByRole('button', { name: '고2' }));
      const button = screen.getByRole('button', { name: '이 선생님께 신청' });
      expect(button).toBeEnabled();
      fireEvent.click(button);
      await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
      expect(screen.queryByTestId('lesson-request-teacher-note')).toBeNull();
    });
    it('역할을 아직 모르는 동안(비회원·확인 전)은 학생처럼 단추가 잠기지 않고 안내도 없다', () => {
      asMember(null);
      render(<LessonRequestPanel />);
      fireEvent.click(screen.getByRole('button', { name: '고2' }));
      expect(
        screen.getByRole('button', { name: '이 선생님께 신청' })
      ).toBeEnabled();
      expect(screen.queryByTestId('lesson-request-teacher-note')).toBeNull();
    });
  });
});
