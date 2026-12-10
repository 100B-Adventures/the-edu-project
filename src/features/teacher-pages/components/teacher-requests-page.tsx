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
import { ChevronRight, Home, Inbox, Users } from 'lucide-react';

/** 신청 한 건. 시안 t-requests.html 97~135: '지금 수업하는 학생인가요' 를 골라야 승인·거절이 저장된다(AC-88g). */
const RequestRow = ({
  request,
  onDone,
}: {
  request: LessonRequestRow;
  onDone: (id: number) => void;
}) => {
  const [existing, setExisting] = useState<boolean | null>(null);
  const [needChoice, setNeedChoice] = useState(false);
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
      existing
    );
    setBusy(false);
    if (result === 'FAILED') {
      setFailed(true);
      return;
    }
    showBottomToast(accept ? '수락했어요' : '거절했어요');
    onDone(request.id);
  };
  return (
    <li className="px-card-pad gap-inline-gap flex flex-col py-3">
      <b className="font-body2-heading text-text-main">
        {request.studentName || '학생'}
        {request.preferredTime ? (
          <small className="font-caption-normal text-gray-9 ml-2">
            {request.preferredTime}
          </small>
        ) : null}
      </b>
      <p className="font-caption-heading text-gray-9">{request.message}</p>
      <fieldset
        data-testid="request-existing"
        className={
          needChoice
            ? 'border-system-warning rounded-card gap-content-gap flex flex-wrap items-center border p-2'
            : 'gap-content-gap flex flex-wrap items-center'
        }
      >
        <legend className="font-caption-heading text-gray-10">
          지금 수업하는 학생인가요
        </legend>
        {[
          { label: '예', value: true },
          { label: '아니오', value: false },
        ].map((option) => (
          <label
            key={option.label}
            className="min-h-touch-min font-body2-heading flex items-center gap-2"
          >
            <input
              type="radio"
              name={`existing-${request.id}`}
              checked={existing === option.value}
              onChange={() => {
                setExisting(option.value);
                setNeedChoice(false);
              }}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      {needChoice && (
        <p
          role="alert"
          className="font-caption-heading text-system-warning"
        >
          지금 수업하는 학생인지 먼저 골라 주세요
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
        <Button
          type="button"
          isLoading={busy}
          onClick={() => void answer(true)}
        >
          수락
        </Button>
        <Button
          type="button"
          variant="outlined"
          disabled={busy}
          onClick={() => void answer(false)}
        >
          거절
        </Button>
      </div>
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
    <PageLayout className="gap-block-gap flex flex-col">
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
        {requests.length > 0 && (
          <ul
            data-testid="teacher-requests-rows"
            className="divide-line-line1 divide-y"
          >
            {requests.map((request) => (
              <RequestRow
                key={request.id}
                request={request}
                onDone={(id) =>
                  setRequests((rows) => rows.filter((row) => row.id !== id))
                }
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
