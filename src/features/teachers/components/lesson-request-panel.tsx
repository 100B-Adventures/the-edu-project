'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { shellRepository } from '@/entities/shell';
import {
  type LessonRequestResult,
  type LessonRequestRow,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';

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
    case 'FAILED':
      return '신청을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요';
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
        className="font-label-heading text-gray-9 min-h-touch-min self-start underline"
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
      className="gap-content-gap flex flex-col"
    >
      <h3 className="font-headline2-heading text-text-main">신청을 보냈어요</h3>
      <div className="border-line-line1 rounded-card gap-inline-gap flex flex-col border p-4">
        <p className="font-body2-heading text-text-main">
          {row?.teacherName ? `${row.teacherName} 1:1` : '1:1'}{' '}
          <span className="bg-orange-1 text-orange-11 rounded-pill px-2 py-0.5">
            확인 대기
          </span>
        </p>
        <p className="font-body2-normal text-gray-9">
          선생님이 확인하면 이 방이 열려요.
        </p>
        {late && (
          <p
            role="status"
            data-testid="lesson-request-late"
            className="font-caption-heading text-system-warning"
          >
            확인이 늦어지고 있어요. 신청 내용은 그대로 보관돼요.
          </p>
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
    <h3 className="font-headline2-heading text-text-main">
      선생님이 신청을 받아 줬어요
    </h3>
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

/** 시안 lesson-teacher.html decl: 선생님이 받지 않은 신청. 사유 칸은 서버에 사유가 생기면 채운다. */
const DeclinedView = ({ row }: { row: LessonRequestRow | null }) => (
  <div
    role="status"
    data-testid="lesson-request-declined"
    className="gap-content-gap flex flex-col"
  >
    <h3 className="font-headline2-heading text-text-main">
      신청이 받아들여지지 않았어요
    </h3>
    {row?.declineReason && (
      <p className="gap-inline-gap flex flex-col">
        <small className="font-caption-normal text-gray-9">
          선생님이 남긴 사유
        </small>
        <span
          data-testid="lesson-request-decline-reason"
          className="font-body1-heading text-text-main"
        >
          {row.declineReason}
        </span>
      </p>
    )}
    <Link
      href="/"
      className="font-label-heading text-orange-11 min-h-touch-min inline-flex items-center"
    >
      홈으로
    </Link>
    <p className="font-body2-normal text-gray-9">
      튜토리얼에서 쓴 노트와 풀이는 그대로 내 노트에 있어요.
    </p>
  </div>
);

/**
 * 1:1 수업 신청서(3.1.9 lesson-teacher.html sheetC: 메시지 + 희망 시간 + 보내기).
 * 선생님 확인 전까지는 "승인 대기"로 보인다. 수락·거절 API 는 아직 없다.
 */
type Track = 'CURRENT_STUDENT' | 'NEW_CONSULT';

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

const TRACKS: { id: Track; title: string; hint: string }[] = [
  {
    id: 'CURRENT_STUDENT',
    title: '지금 이 선생님께 수업받고 있어요',
    hint: '신청하면 선생님이 확인하고 방을 열어요',
  },
  {
    id: 'NEW_CONSULT',
    title: '새 수업을 상담하고 싶어요',
    hint: '학년과 고민을 적으면 선생님이 먼저 확인해요',
  },
];

export const LessonRequestPanel = () => {
  const router = useRouter();
  const [accepting, setAccepting] = useState(true);
  const [track, setTrack] = useState<Track | null>(null);
  const [grade, setGrade] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [goal, setGoal] = useState('');
  const [message, setMessage] = useState('');
  const [time, setTime] = useState('');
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
  useEffect(() => {
    let alive = true;
    void backendExtras.mentorTeacherId().then(async (teacherId) => {
      if (teacherId === null) return;
      const open = await backendExtras.lessonIntakeAccepting(teacherId);
      if (alive) setAccepting(open);
    });
    void backendExtras.myLessonRequests().then((list) => {
      if (alive) setLatest(list[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);
  const notice = lessonRequestNotice(result);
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
      setResult('FAILED');
      return;
    }
    setLatest(null);
    setResult(null);
    setCanceled(true);
    showBottomToast('신청을 취소했어요');
    router.push('/');
  };

  const send = async () => {
    setBusy(true);
    const teacherId = await backendExtras.mentorTeacherId();
    const outcome: LessonRequestResult =
      teacherId === null
        ? 'NO_TEACHER'
        : await backendExtras.sendLessonRequest({
            teacherId,
            message: message.trim(),
            preferredTime: time.trim() || undefined,
            track: track ?? undefined,
            grade: grade.trim() || undefined,
            inviteCode:
              track === 'CURRENT_STUDENT'
                ? inviteCode.trim() || undefined
                : undefined,
            goal:
              track === 'NEW_CONSULT' ? goal.trim() || undefined : undefined,
          });
    // 보낸 직후의 최신 신청을 다시 읽는다. 안 읽으면 옛 신청이 남아 취소가 엉뚱한 줄을 가리키고 72시간 안내가 거짓으로 뜬다.
    if (outcome === 'SENT' || outcome === 'ALREADY_PENDING') {
      const list = await backendExtras.myLessonRequests();
      setLatest(list[0] ?? null);
    }
    setResult(outcome);
    setBusy(false);
  };

  return (
    <section
      aria-label="1:1 수업 신청"
      data-testid="lesson-request-panel"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-headline2-heading text-text-main">1:1 수업 신청</h2>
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
          <div
            role="group"
            aria-label="어떤 학생인가요"
            className="gap-inline-gap grid grid-cols-1 sm:grid-cols-2"
          >
            {TRACKS.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant="unstyled"
                size="none"
                aria-pressed={track === item.id}
                data-testid={`lesson-track-${item.id}`}
                onClick={() => setTrack(item.id)}
                className={
                  track === item.id
                    ? 'rounded-button border-gray-12 bg-gray-12 min-h-16 flex-col items-start border px-4 py-2 text-left text-white'
                    : 'rounded-button border-line-line2 text-text-main min-h-16 flex-col items-start border bg-white px-4 py-2 text-left'
                }
              >
                <b className="font-body2-heading">{item.title}</b>
                <small className="font-caption-normal">{item.hint}</small>
              </Button>
            ))}
          </div>
          {track !== null && (
            <input
              aria-label="학년"
              maxLength={8}
              value={grade}
              onChange={(event) => setGrade(event.target.value)}
              placeholder="학년 (예: 고2)"
              className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
            />
          )}
          {track === 'CURRENT_STUDENT' && (
            <input
              aria-label="선생님께 받은 초대 코드"
              maxLength={40}
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              placeholder="초대 코드 (있으면)"
              className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
            />
          )}
          {track === 'NEW_CONSULT' && (
            <input
              aria-label="바라는 점"
              maxLength={120}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              placeholder="바라는 점 (예: 내신 대비)"
              className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
            />
          )}
          <textarea
            aria-label="신청 내용"
            maxLength={500}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="학년과 지금 어려운 부분을 적어 주세요"
            className="border-line-line2 rounded-control-compact min-h-24 border p-3"
          />
          <input
            aria-label="희망 시간"
            maxLength={100}
            value={time}
            onChange={(event) => setTime(event.target.value)}
            placeholder="희망 수업 시간 (예: 평일 저녁)"
            className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
          />
          <Button
            type="button"
            disabled={busy || message.trim() === ''}
            onClick={() => void send()}
          >
            신청서 보내기
          </Button>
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
            <p
              role="status"
              className="font-caption-heading text-system-warning"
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
            </p>
          )}
        </>
      )}
    </section>
  );
};
