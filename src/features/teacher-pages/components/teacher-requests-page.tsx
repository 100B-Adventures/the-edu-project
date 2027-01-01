'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { PENDING_REQUEST_COUNT_KEY } from '@/features/app-shell/hooks/use-pending-request-count';
import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import {
  type LessonRequestRow,
  type TeacherWeekSummary,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { useInvitationQuery } from '@/features/study-rooms/hooks/use-invitation-query';
import { useToggleInvitation } from '@/features/study-rooms/hooks/use-toggle-invitation';
import { LessonLine } from '@/features/teachers/components/lesson-line';
import { PageLayout } from '@/layout';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { PageTitle } from '@/shared/components/ui/page-title';
import { RadioGroup } from '@/shared/components/ui/radio-group';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Home, Inbox, Users } from 'lucide-react';

import { requestMetaLabel, requestTimeLabel } from '../model/request-time';
import { tutorialLabel, weekMinutesLabel } from '../model/request-tutorial';

const DECLINE_REASONS = [
  '일정이 안 맞아요',
  '지금 정원이 찼어요',
  '지금 수업 중인 학생만 신청받아요',
  '기타',
] as const;

const EXISTING_OPTIONS = [
  { label: '예, 수업 중', value: 'yes' },
  { label: '아니요, 새 학생', value: 'no' },
] as const;

/** 시안 t-requests `.act .btn`: 높이 50·모서리 12, 승인은 진한 주황(--acc-deep) 테두리 없음, 거절은 연한 빨강 테두리·빨강 글자. 390 에서는 두 단추가 한 줄을 반씩(flex:1). */
const APPROVE_BUTTON =
  'bg-odok-ink hover:bg-odok-ink border-transparent h-control-lg! max-shell:flex-1 hover:opacity-90';
const DECLINE_BUTTON =
  'border-odok-acc-line text-odok-bad h-control-lg! max-shell:flex-1';

/** 시안 t-requests "초대 코드 신청이 맨 위": 초대 코드 신청을 앞에 두고, 같은 쪽 안에서는 서버 순서(최신순)를 지킨다. */
const inviteFirst = (rows: LessonRequestRow[]) => [
  ...rows.filter((row) => row.viaInvite),
  ...rows.filter((row) => !row.viaInvite),
];

/**
 * 신청 한 줄(시안 t-requests.html 97~135 변형 A): 줄을 누르면 펴지고, 펼친 곳에서
 * '지금 수업하고 있는 학생인가요' 를 고른 뒤 '승인하고 방 열기' 또는 거절(사유 고르기 → 거절 보내기)을 한다(AC-88g).
 * 고르지 않고 누르면 처리하지 않고 고를 칸을 가리킨다.
 */
const RequestRow = ({
  request,
  open,
  onToggle,
  onDone,
  index,
}: {
  request: LessonRequestRow;
  /** 목록 안 순서(0부터). 누르는 단추의 testid 에 붙는다. */
  index: number;
  open: boolean;
  onToggle: () => void;
  onDone: (id: number, accepted: boolean) => void;
}) => {
  const [existing, setExisting] = useState<boolean | null>(null);
  const [needChoice, setNeedChoice] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<'approve' | 'decline' | null>(null);
  const answer = async (accept: boolean) => {
    if (existing === null) {
      setNeedChoice(true);
      return;
    }
    if (!accept && reason === null) {
      showBottomToast('거절 사유를 골라 주세요');
      return;
    }
    setBusy(true);
    setFailed(null);
    const result = await backendExtras.answerLessonRequest(
      request.id,
      accept,
      existing,
      accept ? undefined : (reason ?? undefined)
    );
    setBusy(false);
    if (result === 'FAILED') {
      setFailed(accept ? 'approve' : 'decline');
      return;
    }
    showBottomToast(
      accept
        ? `승인했어요 · ${request.studentName || '학생'} 1:1 스터디룸이 열렸어요`
        : '거절했어요 · 학생에게 사유가 갔어요'
    );
    onDone(request.id, accept);
  };
  const timeText = requestTimeLabel(request.createdAt ?? '');
  return (
    <li data-testid="teacher-request-row">
      <Button
        type="button"
        variant="unstyled"
        size="none"
        aria-expanded={open}
        data-testid={`teacher-request-open-${index}`}
        onClick={onToggle}
        className={cn(
          // 시안 .rh: 줄 높이 64px 이상, 안 간격 14x20
          'px-card-pad flex min-h-16 w-full items-center justify-between gap-3 py-3.5 text-left',
          open && 'bg-orange-1'
        )}
      >
        <span className="flex min-w-0 flex-col gap-1">
          <b className="font-body2-heading text-text-main truncate">
            {request.studentName || '학생'}
            {request.viaInvite && (
              <span
                data-testid="request-invite-tag"
                className="bg-system-success-alt text-system-success-text font-caption-heading rounded-pill ml-1.5 inline-flex h-6 items-center px-2 align-middle"
              >
                초대 코드
              </span>
            )}
          </b>
          <small className="font-label-heading text-gray-10">
            {requestMetaLabel(request)}
          </small>
        </span>
        <small
          data-testid="request-time"
          className="font-caption-heading text-gray-9 shrink-0 text-right"
        >
          {timeText}
          {timeText && <br />}
          대기
        </small>
      </Button>
      {/* 줄을 접은 뒤 응답이 와도 보이게 펼침 밖에 둔다(시안 .eg-line.bad). */}
      {failed && (
        <LessonLine
          role="alert"
          tone="bad"
          className="mx-4 mb-3"
        >
          {failed === 'approve' ? '승인을 ' : ''}저장하지 못했어요. 다시 눌러
          주세요
        </LessonLine>
      )}
      {open && (
        <div className="px-card-pad gap-inline-gap flex flex-col pb-4">
          {request.message && (
            <p
              data-testid="request-quote"
              className="font-body2-normal text-text-main rounded-card bg-gray-1 px-3.5 py-2.5"
            >
              “{request.message}”
            </p>
          )}
          <p
            data-testid="request-tutorial"
            className={cn(
              'font-caption-heading rounded-pill inline-flex h-7 w-fit items-center px-2.5',
              request.tutorial?.phase === 'DONE'
                ? 'bg-system-success-alt text-system-success-text'
                : 'bg-orange-1 text-orange-10'
            )}
          >
            {tutorialLabel(request.tutorial)}
          </p>
          <div
            data-testid="request-existing"
            className="gap-inline-gap flex flex-col"
          >
            <b
              id={`request-existing-${request.id}`}
              className={cn(
                'font-body1-heading',
                needChoice ? 'text-system-warning' : 'text-text-main'
              )}
            >
              {needChoice ? '먼저 골라 주세요 · ' : ''}지금 수업하고 있는
              학생인가요?
            </b>
            <RadioGroup
              aria-labelledby={`request-existing-${request.id}`}
              aria-invalid={needChoice || undefined}
              value={existing === null ? '' : existing ? 'yes' : 'no'}
              onValueChange={(value) => {
                setExisting(value === 'yes');
                setNeedChoice(false);
              }}
              orientation="horizontal"
              className="gap-inline-gap flex-row items-stretch"
            >
              {EXISTING_OPTIONS.map((option) => (
                <RadioGroup.Item
                  key={option.value}
                  variant="pill"
                  value={option.value}
                >
                  {option.label}
                </RadioGroup.Item>
              ))}
            </RadioGroup>
          </div>
          {declining && (
            <div
              role="radiogroup"
              aria-label="거절 사유"
              className="gap-inline-gap flex flex-col"
            >
              {DECLINE_REASONS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  variant={reason === item ? 'primary' : 'outlined'}
                  aria-pressed={reason === item}
                  className="w-full justify-start"
                  onClick={() => setReason(item)}
                >
                  {item}
                </Button>
              ))}
            </div>
          )}
          {declining && reason === DECLINE_REASONS[2] && (
            <p className="font-caption-heading text-gray-9">
              학생에게 상담 문의 링크가 함께 가요
            </p>
          )}
          <div className="gap-content-gap flex flex-wrap items-center">
            {declining ? (
              <>
                <Button
                  type="button"
                  variant="outlined"
                  isLoading={busy}
                  onClick={() => void answer(false)}
                  className={DECLINE_BUTTON}
                >
                  거절 보내기
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setDeclining(false)}
                >
                  취소
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  isLoading={busy}
                  onClick={() => void answer(true)}
                  className={APPROVE_BUTTON}
                >
                  승인하고 방 열기
                </Button>
                <Button
                  type="button"
                  variant="outlined"
                  disabled={busy}
                  onClick={() => setDeclining(true)}
                  className={DECLINE_BUTTON}
                >
                  거절
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

const LINK_ROW = 'min-h-14 gap-inline-gap flex items-center px-card-pad py-3';

/**
 * 선생님 홈(시안 3.1.9 t-requests, clean-frames t-requests-teacher-empty-390/1280).
 * 위에서 아래로: 제목 → 이번 주 한 줄 → 1:1 신청 카드(빈 상태: 아이콘·제목·초대 코드 안내·초대 링크 복사) → 학생 현황·교무실 두 줄.
 * 신청 카드는 서버 목록(GET /teacher/lesson-requests)에서만 온다. 0건이면 초대 링크 복사 안내(AC-88g).
 * 이번 주 한 줄은 GET /teacher/lesson-requests/week-summary 의 처리 수·쓴 시간이고, 서버가 값을 못 주면 "–" 로 둔다.
 */
const SHORT_CODE = /^[A-Z0-9]{6}$/i;

export const TeacherRequestsPage = () => {
  const rooms = useTeacherDashboardStudyRoomListQuery();
  const room = rooms.data?.[0];
  const invitation = useInvitationQuery(room?.id ?? 0, {
    enabled: room !== undefined,
  });
  const toggle = useToggleInvitation(room?.id ?? 0);
  const queryClient = useQueryClient();
  const [requests, setRequests] = useState<LessonRequestRow[]>([]);
  const [week, setWeek] = useState<TeacherWeekSummary | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  /** M73: 승인하면 그 신청 줄은 사라지고, 방으로 가는 '스터디룸 가기' 한 줄이 남는다. */
  const [approvedNames, setApprovedNames] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    void backendExtras.teacherLessonRequests().then((rows) => {
      if (active) setRequests(inviteFirst(rows));
    });
    void backendExtras.teacherWeekSummary().then((summary) => {
      if (active) setWeek(summary);
    });
    return () => {
      active = false;
    };
  }, []);
  const token = invitation.data?.enabled ? invitation.data.token : null;
  // 문장에 넣는 코드는 불러 줄 수 있는 6자만. 서버 토큰이 긴 값이면 링크 복사만 안내한다(서버 형식은 그대로).
  const shortCode = token && SHORT_CODE.test(token) ? token : null;
  const inviteLink = token
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite?token=${token}`
    : null;

  const copyLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      showBottomToast('초대 링크를 복사했어요. 메시지로 보내면 됩니다');
    } catch {
      // 클립보드 권한이 없는 브라우저에서도 누른 결과가 보이게 링크를 그대로 알려 준다
      showBottomToast(
        `복사하지 못했어요. 이 링크를 직접 보내 주세요: ${inviteLink}`,
        { sensitive: true }
      );
    }
  };

  return (
    <PageLayout className="shell:px-8 shell:pt-7 flex max-w-240! flex-col gap-5">
      <PageTitle className="text-odok-done-title-mobile! odok-title:text-odok-done-title!">
        선생님 홈
      </PageTitle>
      <p
        data-testid="teacher-requests-summary"
        className="border-line-line1 rounded-card font-label-heading text-gray-10 px-card-pad flex flex-wrap items-center gap-x-4 gap-y-1.5 border bg-white py-3"
      >
        <span>이번 주</span>
        <span>
          1:1 신청 처리{' '}
          <b
            className="text-text-main"
            data-testid="week-processed"
          >
            {week ? week.processedRequests : '–'}
          </b>
        </span>
        <span>
          쓴 시간{' '}
          <b
            className="text-text-main"
            data-testid="week-minutes"
          >
            {weekMinutesLabel(week?.minutes)}
          </b>
        </span>
      </p>
      <section
        aria-label="1:1 신청"
        data-testid="teacher-requests-list"
        className="border-line-line1 rounded-card overflow-hidden border bg-white"
      >
        <header className="border-line-line1 px-card-pad flex items-center justify-between border-b py-4">
          <h2 className="font-body1-heading text-text-main flex items-center gap-2 font-black">
            1:1 신청
            <span
              data-testid="teacher-requests-count"
              aria-label={`대기 ${requests.length}건`}
              className="bg-orange-10 font-caption-heading inline-flex size-7 items-center justify-center rounded-full text-white"
            >
              {requests.length}
            </span>
          </h2>
          <span className="font-caption-heading text-gray-9">
            초대 코드 신청이 맨 위
          </span>
        </header>
        {approvedNames.length > 0 && room && (
          <p
            role="status"
            data-testid="teacher-requests-approved"
            className="border-line-line1 px-card-pad gap-content-gap flex flex-wrap items-center justify-between border-b py-3"
          >
            <span className="font-body2-heading text-text-main">
              {`승인했어요 · ${approvedNames[approvedNames.length - 1]} 학생의 1:1 스터디룸이 열렸어요`}
            </span>
            <Button
              asChild
              size="small"
            >
              <Link href={PRIVATE.ROOM.LESSON(room.id)}>스터디룸 가기</Link>
            </Button>
          </p>
        )}
        {requests.length > 0 && (
          <ul
            data-testid="teacher-requests-rows"
            className="divide-line-line1 divide-y"
          >
            {requests.map((request, index) => (
              <RequestRow
                key={request.id}
                index={index}
                request={request}
                open={(openId ?? requests[0]?.id) === request.id}
                onToggle={() =>
                  setOpenId(
                    (openId ?? requests[0]?.id) === request.id ? 0 : request.id
                  )
                }
                onDone={(id, accepted) => {
                  if (accepted)
                    setApprovedNames((names) => [
                      ...names,
                      request.studentName || '학생',
                    ]);
                  setRequests((rows) => rows.filter((row) => row.id !== id));
                  // 처리한 만큼 '이번 주' 처리 수·쓴 시간도 새로 읽는다.
                  void backendExtras.teacherWeekSummary().then(setWeek);
                  // 메뉴 옆 '신청 N건' 숫자도 같은 순간 줄어야 한다(시안 t-requests 단일 건수).
                  void queryClient.invalidateQueries({
                    queryKey: PENDING_REQUEST_COUNT_KEY,
                  });
                  // 답한 줄이 사라지면 남은 줄 맨 위가 다시 열린다(시안 '다음 신청 먼저 보기').
                  setOpenId(null);
                }}
              />
            ))}
          </ul>
        )}
        {requests.length === 0 && (
          <div className="teacher-requests-empty flex flex-col items-center px-5 py-10 text-center">
            <Inbox
              aria-hidden
              className="text-text-main size-8"
            />
            <b className="teacher-requests-empty-title text-text-main">
              새 1:1 신청이 없어요
            </b>
            <p
              className="teacher-requests-empty-text text-gray-10"
              data-clarity-mask={shortCode ? true : undefined}
            >
              {shortCode
                ? `수업하는 학생에게 초대 링크나 코드 ${shortCode} 를 보내면 신청 없이 바로 들어와요`
                : '수업하는 학생에게 초대 링크를 보내면 신청 없이 바로 들어와요'}
            </p>
            {token ? (
              <Button
                type="button"
                variant="outlined"
                data-testid="teacher-requests-copy"
                onClick={() => void copyLink()}
              >
                초대 링크 복사
              </Button>
            ) : (
              <Button
                type="button"
                variant="outlined"
                data-testid="teacher-requests-copy"
                disabled={!room || toggle.isPending}
                onClick={() => toggle.mutate(true)}
              >
                초대 링크 만들기
              </Button>
            )}
          </div>
        )}
      </section>
      <nav
        aria-label="바로가기"
        data-testid="teacher-requests-shortcuts"
        className="border-line-line1 rounded-card divide-line-line1 divide-y overflow-hidden border bg-white"
      >
        <Link
          href={PRIVATE.DASHBOARD.TEACHER}
          className={LINK_ROW}
        >
          <Users
            aria-hidden
            className="text-text-main size-5"
          />
          <b className="font-body2-heading text-text-main">학생 현황</b>
          <small className="font-caption-heading text-gray-9 flex-1">
            오늘 노트 올린 학생
          </small>
          <ChevronRight
            aria-hidden
            className="text-gray-8 size-5"
          />
        </Link>
        {room && (
          <Link
            href={PRIVATE.ROOM.DETAIL(room.id)}
            className={LINK_ROW}
          >
            <Home
              aria-hidden
              className="text-text-main size-5"
            />
            <b className="font-body2-heading text-text-main">교무실</b>
            <small className="font-caption-heading text-gray-9 flex-1">
              {room.name}
            </small>
            <ChevronRight
              aria-hidden
              className="text-gray-8 size-5"
            />
          </Link>
        )}
      </nav>
    </PageLayout>
  );
};
