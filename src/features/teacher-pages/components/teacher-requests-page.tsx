'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import {
  type LessonRequestRow,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { useInvitationQuery } from '@/features/study-rooms/hooks/use-invitation-query';
import { useToggleInvitation } from '@/features/study-rooms/hooks/use-toggle-invitation';
import { PageLayout } from '@/layout';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { ChevronRight, Home, Inbox, Users } from 'lucide-react';

const DECLINE_REASONS = [
  '일정이 안 맞아요',
  '지금 정원이 찼어요',
  '지금 수업 중인 학생만 신청받아요',
  '기타',
] as const;

const EXISTING_OPTIONS = [
  { label: '예, 수업 중', value: true },
  { label: '아니요, 새 학생', value: false },
] as const;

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
}: {
  request: LessonRequestRow;
  open: boolean;
  onToggle: () => void;
  onDone: (id: number, accepted: boolean) => void;
}) => {
  const [existing, setExisting] = useState<boolean | null>(null);
  const [needChoice, setNeedChoice] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const answer = async (accept: boolean) => {
    if (existing === null) {
      setNeedChoice(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    const result = await backendExtras.answerLessonRequest(
      request.id,
      accept,
      existing,
      accept ? undefined : (reason ?? undefined)
    );
    setBusy(false);
    if (result === 'FAILED') {
      setFailed(true);
      return;
    }
    showBottomToast(
      accept
        ? `승인했어요 · ${request.studentName || '학생'} 1:1 스터디룸이 열렸어요`
        : '거절했어요 · 학생에게 사유가 갔어요'
    );
    onDone(request.id, accept);
  };
  return (
    <li data-testid="teacher-request-row">
      <Button
        type="button"
        variant="unstyled"
        size="none"
        aria-expanded={open}
        onClick={onToggle}
        className="min-h-touch-min px-card-pad w-full justify-between gap-3 py-3 text-left"
      >
        <span className="flex min-w-0 flex-col">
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
          <small className="font-caption-normal text-gray-9">
            {request.preferredTime ?? '요일 미정'}
          </small>
        </span>
        <small className="font-caption-heading text-gray-9 shrink-0">
          대기
        </small>
      </Button>
      {open && (
        <div className="px-card-pad gap-inline-gap flex flex-col pb-4">
          {request.message && (
            <p className="font-body2-normal text-text-main">
              “{request.message}”
            </p>
          )}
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
            <div
              role="radiogroup"
              aria-labelledby={`request-existing-${request.id}`}
              className="gap-inline-gap flex"
              onKeyDown={(event) => {
                // W3C Radio Group Pattern: 방향키는 고르면서 옮긴다(끝에서 처음으로 돈다).
                const step =
                  event.key === 'ArrowRight' || event.key === 'ArrowDown'
                    ? 1
                    : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                      ? -1
                      : 0;
                if (step === 0) return;
                event.preventDefault();
                const current = EXISTING_OPTIONS.findIndex(
                  (option) => option.value === existing
                );
                const next =
                  (Math.max(current, 0) + step + EXISTING_OPTIONS.length) %
                  EXISTING_OPTIONS.length;
                setExisting(EXISTING_OPTIONS[next]!.value);
                setNeedChoice(false);
                event.currentTarget
                  .querySelectorAll<HTMLElement>('[role="radio"]')
                  [next]?.focus();
              }}
            >
              {EXISTING_OPTIONS.map((option, index) => (
                <Button
                  key={option.label}
                  type="button"
                  variant="unstyled"
                  size="none"
                  role="radio"
                  aria-checked={existing === option.value}
                  // 한 번에 한 칸만 Tab 으로 들어간다: 고른 것, 아직 안 골랐으면 첫 번째
                  tabIndex={
                    existing === option.value ||
                    (existing === null && index === 0)
                      ? 0
                      : -1
                  }
                  onClick={() => {
                    setExisting(option.value);
                    setNeedChoice(false);
                  }}
                  className={cn(
                    'min-h-touch-min rounded-card font-body2-heading inline-flex cursor-pointer items-center justify-center border px-4 transition-colors',
                    existing === option.value
                      ? 'border-gray-12 bg-gray-12 text-white'
                      : cn(
                          'text-text-main hover:bg-gray-1 bg-white',
                          needChoice
                            ? 'border-system-warning'
                            : 'border-line-line2'
                        )
                  )}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
          {declining && (
            <div
              role="radiogroup"
              aria-label="거절 사유"
              className="gap-inline-gap flex flex-wrap"
            >
              {DECLINE_REASONS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="small"
                  variant={reason === item ? 'primary' : 'outlined'}
                  aria-pressed={reason === item}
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
          {failed && (
            <p
              role="alert"
              className="font-caption-heading text-system-warning"
            >
              저장하지 못했어요. 다시 눌러 주세요
            </p>
          )}
          <div className="gap-content-gap flex">
            {declining ? (
              <>
                <Button
                  type="button"
                  variant="outlined"
                  isLoading={busy}
                  onClick={() => void answer(false)}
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
                >
                  승인하고 방 열기
                </Button>
                <Button
                  type="button"
                  variant="outlined"
                  disabled={busy}
                  onClick={() => setDeclining(true)}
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

const LINK_ROW =
  'min-h-touch-min gap-inline-gap flex items-center px-card-pad py-3';

/**
 * 선생님 홈(시안 3.1.9 t-requests, clean-frames t-requests-teacher-empty-390/1280).
 * 위에서 아래로: 제목 → 이번 주 한 줄 → 1:1 신청 카드(빈 상태: 아이콘·제목·초대 코드 안내·초대 링크 복사) → 학생 현황·교무실 두 줄.
 * 신청 카드는 서버 목록(GET /teacher/lesson-requests)에서만 온다. 0건이면 초대 링크 복사 안내(AC-88g).
 * 이번 주 한 줄의 공개선언 확인·쓴 시간은 집계 API 가 없어 "–" 로 둔다.
 */
export const TeacherRequestsPage = () => {
  const rooms = useTeacherDashboardStudyRoomListQuery();
  const room = rooms.data?.[0];
  const invitation = useInvitationQuery(room?.id ?? 0, {
    enabled: room !== undefined,
  });
  const toggle = useToggleInvitation(room?.id ?? 0);
  const [requests, setRequests] = useState<LessonRequestRow[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  /** M73: 승인하면 그 신청 줄은 사라지고, 방으로 가는 '스터디룸 가기' 한 줄이 남는다. */
  const [approvedNames, setApprovedNames] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    void backendExtras.teacherLessonRequests().then((rows) => {
      if (active) setRequests(rows);
    });
    return () => {
      active = false;
    };
  }, []);
  const token = invitation.data?.enabled ? invitation.data.token : null;
  const inviteLink = token
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite?token=${token}`
    : null;

  const copyLink = async () => {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    showBottomToast('초대 링크를 복사했어요. 메시지로 보내면 됩니다');
  };

  return (
    <PageLayout className="gap-block-gap flex max-w-240! flex-col">
      <PageTitle>선생님 홈</PageTitle>
      <p
        data-testid="teacher-requests-summary"
        className="border-line-line1 rounded-card font-caption-heading text-gray-9 px-card-pad flex flex-wrap items-center gap-x-5 gap-y-1 border bg-white py-3"
      >
        <span>이번 주</span>
        <span>
          1:1 신청 처리 <b className="text-text-main">0</b>
        </span>
        <span>
          공개선언 확인 <b className="text-text-main">–</b>
        </span>
        <span>
          쓴 시간 <b className="text-text-main">–</b>
        </span>
      </p>
      <section
        aria-label="1:1 신청"
        data-testid="teacher-requests-list"
        className="border-line-line1 rounded-card overflow-hidden border bg-white"
      >
        <header className="border-line-line1 px-card-pad flex items-center justify-between border-b py-4">
          <h2 className="font-body1-heading text-text-main flex items-center gap-2">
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
            {requests.map((request) => (
              <RequestRow
                key={request.id}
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
                }}
              />
            ))}
          </ul>
        )}
        {requests.length === 0 && (
          <div className="gap-content-gap px-card-pad flex flex-col items-center py-10 text-center">
            <Inbox
              aria-hidden
              className="text-text-main size-8"
            />
            <b className="font-body1-heading text-text-main">
              새 1:1 신청이 없어요
            </b>
            <p className="font-caption-heading text-gray-9">
              {token
                ? `수업하는 학생에게 초대 링크나 코드 ${token} 를 보내면 신청 없이 바로 들어와요`
                : '수업하는 학생에게 초대 링크나 코드를 보내면 신청 없이 바로 들어와요'}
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
