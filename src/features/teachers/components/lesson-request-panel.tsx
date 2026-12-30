'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { shellRepository } from '@/entities/shell';
import { repository as studentRepository } from '@/entities/student';
import {
  type LessonRequestResult,
  type LessonRequestRow,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import {
  PRIVATE,
  PUBLIC,
  TEACHER,
  toPublicTeacherName,
} from '@/shared/constants';
import { cn } from '@/shared/lib';
import { useMemberStore } from '@/store';
import { Clock } from 'lucide-react';

import {
  EMPTY_INQUIRY,
  type InquiryDraft,
  LessonInquiryCard,
  inquiryFields,
  inquirySummary,
} from './lesson-inquiry-card';
import { LessonLine } from './lesson-line';
import {
  LessonRequestFields,
  type RequestTrack,
  gradeForServer,
  gradeFromSignup,
} from './lesson-request-fields';
import { WaitTutorialCard } from './lesson-wait-tutorial';

const LATE_MS = 72 * 3_600_000;

/** 보낸 뒤·이미 보낸 뒤·로그인 필요·실패 각각 사용자에게 보이는 문구(3.1.9 lesson-teacher.html 대기·late). */
export const lessonRequestNotice = (
  result: LessonRequestResult | null
): string | null => {
  switch (result) {
    case 'SENT':
      return '신청을 보냈어요 · 선생님이 확인하면 알려 드려요';
    case 'ALREADY_PENDING':
      return '이미 보낸 신청이 있어요 · 선생님이 확인 중이에요. 신청 내용은 그대로 보관돼요';
    case 'LOGIN':
      return '로그인하면 신청서를 보낼 수 있어요';
    case 'NO_TEACHER':
      return '신청받을 선생님을 찾지 못했어요. 선생님 정보가 아직 준비되지 않은 상태라 신청이 나가지 않았어요';
    case 'NOT_ACCEPTING':
      return '지금은 새 수업을 받지 않아요';
    case 'CODE_INVALID':
      return '맞는 코드가 없어요. 코드 없이도 신청할 수 있어요';
    case 'CODE_LOCKED':
      return '잠시 뒤 다시 입력해 주세요 · 10분 동안 5번 틀렸어요';
    case 'FAILED':
      return '신청을 보내지 못했어요. 적은 내용은 그대로 있어요';
    default:
      return null;
  }
};

/**
 * 시안 lesson-teacher.html:153 의 "신청을 취소할까요?" 확인. 브라우저 confirm 창은 앱 안 브라우저·자동 시험에서
 * 막히거나 자동으로 닫혀 요청이 안 나가므로(QA b06295b), 화면 안 두 단계 확인으로 둔다.
 */
const CancelRow = ({ onCancel }: { onCancel: () => void }) => {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button
        variant="unstyled"
        type="button"
        data-testid="lesson-request-cancel"
        onClick={() => setAsking(true)}
        className="font-body2-heading text-odok-bad min-h-touch-min self-start underline underline-offset-3"
      >
        신청 취소
      </Button>
    );
  }
  return (
    <div
      role="alertdialog"
      aria-label="신청 취소 확인"
      data-testid="lesson-request-cancel-confirm"
      className="gap-content-gap flex flex-col"
    >
      <p className="font-body2-heading text-text-main">
        신청을 취소할까요? 튜토리얼 기록은 그대로 남아요
      </p>
      <div className="gap-content-gap flex flex-wrap">
        <Button
          type="button"
          data-testid="lesson-request-cancel-yes"
          onClick={onCancel}
        >
          취소하기
        </Button>
        <Button
          type="button"
          variant="outlined"
          data-testid="lesson-request-cancel-no"
          onClick={() => setAsking(false)}
        >
          그대로 두기
        </Button>
      </div>
    </div>
  );
};

/** 시안 lesson-teacher.html waitA·late(): 신청을 보낸 뒤 선생님 확인을 기다리는 화면. 72시간이 지나면 늦어짐 안내. */
const WaitingView = ({
  row,
  onCancel,
}: {
  row: LessonRequestRow | null;
  onCancel: () => void;
}) => {
  const sentAt = row?.createdAt ? Date.parse(row.createdAt) : NaN;
  const late = Number.isFinite(sentAt) && Date.now() - sentAt > LATE_MS;
  return (
    <div
      role="status"
      data-testid="lesson-request-waiting"
      className="flex flex-col gap-5"
    >
      <h1 className="font-title-heading text-text-main">신청을 보냈어요</h1>
      {/* 시안 .wr: 모서리 20, 안 간격 20, 줄 간격 14, 선생님 이름 19px */}
      <div className="border-line-line1 rounded-odok-done-card flex flex-col gap-3.5 border bg-white p-5">
        <div className="flex items-center gap-3.5">
          <OdokImage
            src={ODOK_ASSETS.icon.profileTeacher}
            alt=""
            className="bg-line-line1 size-12 shrink-0 rounded-full object-cover"
          />
          <div className="flex min-w-0 flex-col items-start gap-1">
            <p className="font-headline2-heading text-text-main">
              {row?.teacherName
                ? `${toPublicTeacherName(row.teacherName)} 1:1`
                : '1:1'}
            </p>
            <span className="bg-orange-1 text-orange-11 font-caption-heading rounded-pill inline-flex items-center gap-1 px-2 py-0.5">
              <Clock
                aria-hidden
                className="size-3.5"
              />
              확인 대기
            </span>
          </div>
        </div>
        <p className="font-body2-heading text-gray-10">
          선생님이 확인하면 이 방이 열려요.
        </p>
        {row?.delayed && (
          <LessonLine
            role="status"
            data-testid="lesson-request-busy"
          >
            오늘 신청이 많아 선생님 확인이 늦어질 수 있어요
          </LessonLine>
        )}
        {late && (
          <LessonLine
            role="status"
            data-testid="lesson-request-late"
          >
            확인이 늦어지고 있어요. 신청 내용은 그대로 보관돼요.
          </LessonLine>
        )}
      </div>
      <WaitTutorialCard />
      {row && <CancelRow onCancel={onCancel} />}
    </div>
  );
};

/**
 * M92: 선생님이 승인한 뒤 다시 들어온 학생. 시안 대기 화면에는 승인으로 넘어가는 동작이 없어(PRD AC-64j·64k)
 * 대기 카드 대신 '스터디룸 가기' 로 방을 연다. 방 번호는 학생 유형 조회(primaryStudyRoomId)에서 온다.
 */
const AcceptedView = ({ roomId }: { roomId: number | null }) => (
  <div
    role="status"
    data-testid="lesson-request-accepted"
    className="gap-content-gap flex flex-col"
  >
    <h1 className="font-title-heading text-text-main">
      선생님이 신청을 받아 줬어요
    </h1>
    <p className="font-body2-normal text-gray-9">
      1:1 스터디룸이 열렸어요. 수업노트와 다음 수업을 거기서 봐요.
    </p>
    {roomId !== null && (
      <Button
        asChild
        size="cta"
        className="self-start"
      >
        <Link href={PRIVATE.ROOM.LESSON(roomId)}>스터디룸 가기</Link>
      </Button>
    )}
  </div>
);

/**
 * 시안 lesson-teacher.html decl(): 선생님이 받지 않은 신청. 카드 안에 선생님 사진·이름·"선생님이 남긴 사유"·사유·홈으로, 카드 밖 안내 한 줄.
 * 사유 칸은 서버에 사유가 있을 때만 채운다. 다른 선생님 길(D-168, PR 863)은 카드 안 링크로 둔다.
 */
const DeclinedView = ({ row }: { row: LessonRequestRow | null }) => (
  <div
    role="status"
    data-testid="lesson-request-declined"
    className="gap-content-gap flex flex-col"
  >
    <h1 className="font-title-heading text-text-main">
      신청이 받아들여지지 않았어요
    </h1>
    <div
      data-testid="lesson-request-declined-card"
      className="border-line-line1 rounded-card gap-content-gap p-card-pad flex flex-col border bg-white"
    >
      <div className="gap-inline-gap flex items-center">
        <OdokImage
          src={ODOK_ASSETS.icon.profileTeacher}
          alt=""
          className="bg-line-line1 size-12 rounded-full object-cover"
        />
        <div className="flex min-w-0 flex-col">
          <b className="font-headline2-heading text-text-main">
            {toPublicTeacherName(row?.teacherName ?? '') || TEACHER.name}
          </b>
          {row?.declineReason && (
            <small className="font-caption-heading text-gray-10">
              선생님이 남긴 사유
            </small>
          )}
        </div>
      </div>
      {row?.declineReason && (
        <p
          data-testid="lesson-request-decline-reason"
          className="font-body1-heading text-text-main"
        >
          {row.declineReason}
        </p>
      )}
      {/* PRD AC-64l: 막다른 길이 되지 않게 홈으로와 다른 선생님 알아보기를 모두 둔다. */}
      <div className="gap-content-gap flex flex-wrap">
        <Link
          href="/"
          className="font-label-heading text-gray-10 min-h-touch-min inline-flex items-center underline underline-offset-4"
        >
          홈으로
        </Link>
        <Link
          href={PUBLIC.CORE.LIST.TEACHERS}
          data-testid="lesson-request-declined-other"
          className="font-label-heading text-orange-11 min-h-touch-min inline-flex items-center underline underline-offset-4"
        >
          다른 선생님 알아보기
        </Link>
      </div>
    </div>
    <p
      data-testid="lesson-request-declined-note"
      className="font-body2-normal text-gray-9"
    >
      튜토리얼에서 쓴 노트와 풀이는 그대로 내 노트에 있어요.
    </p>
  </div>
);

/**
 * 1:1 수업 신청서(3.1.9 lesson-teacher.html sheetC: 메시지 + 희망 시간 + 보내기).
 * 선생님 확인 전까지는 "승인 대기"로 보인다. 수락·거절 API 는 아직 없다.
 */
/** 시안 lesson-teacher.html empty(): 선생님이 새 신청을 받지 않을 때(Q4). */
const NotAcceptingView = () => (
  <div
    role="status"
    data-testid="lesson-intake-closed"
    className="gap-content-gap flex flex-col"
  >
    <h3 className="font-headline2-heading text-text-main">
      지금은 새 수업을 받지 않아요
    </h3>
    <p className="font-body2-normal text-gray-9">
      프로필과 수업 방식을 먼저 보고, 신청이 열리면 알려 드릴게요.
    </p>
  </div>
);

export const LessonRequestPanel = () => {
  const router = useRouter();
  // 선생님 계정은 학생 화면을 미리 볼 뿐 신청은 못 보낸다(서버가 /student/** 를 학생에게만 연다).
  // 역할을 아직 모르는 동안(member 없음)은 학생처럼 둬서 학생의 단추가 잠기거나 깜빡이지 않게 한다.
  const isTeacher =
    useMemberStore((state) => state.member?.role) === 'ROLE_TEACHER';
  const [accepting, setAccepting] = useState(true);
  const [track, setTrack] = useState<RequestTrack>('CURRENT_STUDENT');
  // 학년은 필수다. 가입 학년으로 미리 채우고(없으면 아무것도 고르지 않은 채 시작), 고를 때까지 신청 단추가 막힌다.
  const [grade, setGrade] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [goal, setGoal] = useState('');
  const [inquiry, setInquiry] = useState<InquiryDraft>(EMPTY_INQUIRY);
  const [message, setMessage] = useState('');
  const [days, setDays] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LessonRequestResult | null>(null);
  const [latest, setLatest] = useState<LessonRequestRow | null>(null);
  const [canceled, setCanceled] = useState(false);
  const [acceptedRoomId, setAcceptedRoomId] = useState<number | null>(null);
  const latestStatus = latest?.status;
  // 승인된 신청이 있을 때만 학생 대표 방 번호를 읽는다(질의 라이브러리 없이 한 번).
  useEffect(() => {
    if (latestStatus !== 'ACCEPTED') return;
    let alive = true;
    void shellRepository
      .getTrack()
      .then((track) => {
        if (alive) setAcceptedRoomId(track.primaryStudyRoomId ?? null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [latestStatus]);
  // 선생님 미리보기에서는 학생 전용 조회(/student/**)를 보내지 않는다(403).
  useEffect(() => {
    if (isTeacher) return;
    let alive = true;
    void studentRepository.mypage.basicInfo
      .getBasicInfo()
      .then((info) => {
        const fromSignup = gradeFromSignup(info.schoolLevel, info.currentGrade);
        // 학생이 먼저 골랐으면 덮어쓰지 않는다.
        if (alive && fromSignup) setGrade((prev) => prev || fromSignup);
      })
      .catch(() => undefined); // 로그인 전·불러오기 실패면 미선택으로 둔다
    return () => {
      alive = false;
    };
  }, [isTeacher]);
  useEffect(() => {
    let alive = true;
    void backendExtras.mentorTeacherId().then(async (teacherId) => {
      if (teacherId === null) return;
      const open = await backendExtras.lessonIntakeAccepting(teacherId);
      if (alive) setAccepting(open);
    });
    if (!isTeacher) {
      void backendExtras.myLessonRequests().then((list) => {
        if (alive) setLatest(list[0] ?? null);
      });
    }
    return () => {
      alive = false;
    };
  }, [isTeacher]);
  // 코드 오류·잠금은 초대 코드 칸 바로 아래에 보인다(시안 fields(e) e2=code|lock). 나머지는 신청서 끝에 둔다.
  const codeError =
    track === 'CURRENT_STUDENT' &&
    (result === 'CODE_INVALID' || result === 'CODE_LOCKED');
  const notice = codeError ? null : lessonRequestNotice(result);
  const waiting =
    result === 'SENT' ||
    result === 'ALREADY_PENDING' ||
    (result === null && latest?.status === 'PENDING');
  const declined = result === null && latest?.status === 'DECLINED';
  const accepted = result === null && latest?.status === 'ACCEPTED';

  // 시안 lesson-teacher.html:153: 확인 뒤 취소하고 "신청을 취소했어요". 신청 전 상태(폼)로 돌아간다.
  const cancel = async () => {
    if (!latest) return;
    const outcome = await backendExtras.cancelLessonRequest(latest.id);
    if (outcome === 'FAILED') {
      // 대기 화면에 머문다. 신청서의 "보내지 못했어요" 문구는 취소 실패에 쓰지 않는다.
      showBottomToast('신청을 취소하지 못했어요. 다시 눌러 주세요');
      return;
    }
    setLatest(null);
    setResult(null);
    setCanceled(true);
    showBottomToast('신청을 취소했어요');
    router.push('/');
  };

  const send = async () => {
    if (isTeacher) return;
    setBusy(true);
    const teacherId = await backendExtras.mentorTeacherId();
    const outcome: LessonRequestResult =
      teacherId === null
        ? 'NO_TEACHER'
        : await backendExtras.sendLessonRequest({
            teacherId,
            // 서버가 빈 메시지를 400 으로 거절한다(12-15 걷기). 시안의 한 줄은 선택이라 비우면 학년으로 채운다.
            // 상담 신청서(시안 inquiry())는 FDD NB-16 대로 applicant·score·wanted·blocked·days 를 따로 보내고 message 는 요약.
            message:
              track === 'NEW_CONSULT'
                ? inquirySummary(inquiry, gradeForServer(grade))
                : message.trim() ||
                  `${gradeForServer(grade)} 학생이 1:1 수업을 신청해요`,
            preferredTime:
              track === 'NEW_CONSULT'
                ? inquiry.when.trim() || undefined
                : days.length > 0
                  ? days.join(' · ')
                  : undefined,
            track,
            grade: gradeForServer(grade.trim()) || undefined,
            inviteCode:
              track === 'CURRENT_STUDENT'
                ? inviteCode.trim() || undefined
                : undefined,
            ...(track === 'NEW_CONSULT' ? inquiryFields(inquiry) : {}),
          });
    // 보낸 직후의 최신 신청을 다시 읽는다. 안 읽으면 옛 신청이 남아 취소가 엉뚱한 줄을 가리키고 72시간 안내가 거짓으로 뜬다.
    if (outcome === 'SENT' || outcome === 'ALREADY_PENDING') {
      const list = await backendExtras.myLessonRequests();
      setLatest(list[0] ?? null);
    }
    setResult(outcome);
    setBusy(false);
  };

  const showForm = !waiting && !accepted && !declined && accepting;
  const sent = waiting || accepted || declined;
  return (
    <section
      aria-label="1:1 수업 신청"
      data-testid="lesson-request-panel"
      className={
        showForm || sent
          ? cn('flex flex-col', showForm ? 'gap-6' : 'gap-block-gap')
          : 'border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white'
      }
    >
      {!sent && (
        <h1
          className={
            showForm
              ? 'font-title-heading max-shell:text-2xl text-text-main'
              : 'font-headline2-heading text-text-main'
          }
        >
          1:1 수업 신청
        </h1>
      )}
      {waiting ? (
        <WaitingView
          row={latest}
          onCancel={cancel}
        />
      ) : accepted ? (
        <AcceptedView roomId={acceptedRoomId} />
      ) : declined ? (
        <DeclinedView row={latest} />
      ) : !accepting ? (
        <NotAcceptingView />
      ) : (
        <>
          <LessonRequestFields
            track={track}
            onTrack={setTrack}
            grade={grade}
            onGrade={setGrade}
            inviteCode={inviteCode}
            onInviteCode={setInviteCode}
            codeError={codeError ? lessonRequestNotice(result) : null}
            days={days}
            onDays={setDays}
            goal={goal}
            onGoal={setGoal}
            message={message}
            onMessage={setMessage}
            consult={
              <LessonInquiryCard
                draft={inquiry}
                onDraft={setInquiry}
                grade={grade}
                onGrade={setGrade}
                busy={busy || isTeacher}
                onSend={() => void send()}
                sendLabel={
                  result === 'FAILED' ? '다시 보내기' : '상담 신청서 보내기'
                }
              />
            }
          />
          {canceled && !notice && (
            <p
              role="status"
              data-testid="lesson-request-canceled"
              className="font-caption-heading text-gray-9"
            >
              신청을 취소했어요
            </p>
          )}
          {notice && (
            <LessonLine
              role={result === 'FAILED' ? 'alert' : 'status'}
              tone={result === 'FAILED' ? 'bad' : 'info'}
            >
              {notice}{' '}
              {result === 'LOGIN' && (
                <Link
                  href={'/login'}
                  className="underline"
                >
                  로그인
                </Link>
              )}
            </LessonLine>
          )}
          {isTeacher && (
            <p
              role="status"
              data-testid="lesson-request-teacher-note"
              className="font-caption-heading text-gray-9"
            >
              학생에게 보이는 화면이에요. 선생님 계정으로는 신청을 보낼 수
              없어요.
            </p>
          )}
          {/* 시안 .bar: 아래에 붙는 신청 막대. 모바일은 아래 탭 위에 얹힌다. 상담 신청서(NEW_CONSULT)는 막대 없이 카드 안 단추(시안 bar 숨김). */}
          {track === 'CURRENT_STUDENT' && (
            <>
              {/* 1024 이상: 막대가 본문 칸이 아니라 셸 본문 전체 폭에 붙는다(시안 .bar, 디자인 QA lesson.teacher). 막대가 흐름에서 빠지니 그만큼 비운다. */}
              <div
                aria-hidden
                className="shell:block hidden h-20"
              />
              <div
                data-testid="lesson-request-bar"
                data-sticky-action-bar
                className="border-line-line1 bg-gray-1 shell:bottom-0 shell:fixed shell:right-0 shell:left-odok-sidebar-width shell:mx-0 shadow-sticky-bar sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex justify-center border-t px-4 py-3 md:-mx-6 md:px-6"
              >
                <Button
                  type="button"
                  size="none"
                  disabled={busy || isTeacher || grade === ''}
                  onClick={() => void send()}
                  // 시안 .bar .btn: 높이 52·글자 16, 꺼져도 같은 굵기
                  className="font-body2-heading h-control-md px-button-wide-x w-full max-w-158"
                  data-testid="lesson-request-send"
                >
                  {result === 'FAILED' ? '다시 보내기' : '이 선생님께 신청'}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
};
