'use client';

import { type ReactNode, useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { QuestionBody } from '@/features/open-challenge/components/solve/question-body';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { useMemberStore } from '@/store';

import { PaperUnderlay } from '../paper/paper-underlay';
import { numberPins, pinCountLabel } from '../pins/pin-model';
import {
  answerLabel,
  choiceLine,
  studentShortName,
  submittedLabel,
} from './teacher-solution-labels';
import { TeacherSolutionPaper } from './teacher-solution-paper';
import { PinComposer, PinReader } from './teacher-solution-pin-box';
import { TeacherPinList } from './teacher-solution-pin-list';
import { httpStatus, useTeacherSolution } from './use-teacher-solution';

const NOTE =
  'border-line-line1 rounded-card font-body2-heading text-text-main flex flex-wrap items-center gap-3 border bg-white px-4 py-3.5';

/**
 * 머리 줄 단추(시안 .meta .bt): 보이는 높이 30px, 누르는 자리 44px.
 * 1023 이하는 모든 단추에 min-height 44px 가 걸려(globals.css) 테두리는 안쪽 칸에 그린다.
 */
const HeadButton = ({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button
    type="button"
    variant="unstyled"
    size="none"
    className="group min-h-touch-min rounded-pill"
    onClick={onClick}
  >
    <span className="border-line-line2 rounded-pill font-caption-heading text-text-main group-hover:bg-gray-1 h-chip-visible px-button-chip-x inline-flex items-center border bg-white">
      {children}
    </span>
  </Button>
);

/** t.solnote · 학생 풀이를 보고 한 자리에 핀을 꽂는다. */
export const TeacherSolutionScreen = ({
  studentId,
  noteId,
}: {
  studentId: number;
  noteId: number;
}) => {
  const router = useRouter();
  const param = Number(useSearchParams().get('versionNo'));
  const urlVersion = Number.isInteger(param) && param > 0 ? param : undefined;
  const state = useTeacherSolution(studentId, noteId, urlVersion);
  const myId = useMemberStore((store) => store.member?.id);
  const [broken, setBroken] = useState<string | null>(null);
  const { detail, pins: pinQuery, viewed, old, draft, openId } = state;
  const studentPath = `/dashboard/teacher/students/${studentId}`;
  const home = (
    <Button
      asChild
      variant="primary"
      size="medium"
    >
      <Link href="/dashboard/teacher">학생 현황으로</Link>
    </Button>
  );

  const { writing, close } = state;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !writing) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [writing, close]);

  const data = detail.data;
  // 시안 t-solnote 머리: "학생 상세" 아래에 학생 이름.
  useShellSub(data?.studentName ?? '');
  const status = httpStatus(detail.error);
  const forbidden = status === 403 || status === 404;
  const version = data?.versions.find((item) => item.versionNo === viewed);
  const png = version?.pngUrl ?? null;
  const noPaper = !png || broken === png;

  // 번호는 거둔 핀까지 세어 다시 꽂아도, 학생 화면에서도 같다.
  const all = (pinQuery.data ?? [])
    .filter((pin) => pin.authorKind !== 'STUDENT')
    .sort((a, b) => a.id - b.id);
  const numbers = numberPins(all);
  const shown = all.filter((pin) => pin.status !== 'HIDDEN');
  // 다른 선생님이 거둔 핀은 목록에 없어 판의 전체 수도 함께 본다.
  const draftNumber =
    Math.max(numbers.size, version?.teacherPinTotal ?? 0, ...numbers.values()) +
    1;
  const pinsReady = pinQuery.data !== undefined && !pinQuery.isError;
  const canPlace = pinsReady && !old && !noPaper;
  const isMine = (pin: (typeof all)[number]) =>
    pin.authorKind === 'TEACHER' &&
    myId !== undefined &&
    pin.author?.memberId === myId;
  const opened = shown.find((pin) => pin.id === openId);
  const studentName = studentShortName(data?.studentName ?? '');
  const older = data?.versions
    .filter((item) => item.versionNo < (viewed ?? 0) && item.pinCount > 0)
    .at(-1);
  const chip = pinCountLabel(shown);

  const goVersion = (versionNo?: number) => {
    state.leaveVersion();
    router.push(
      `${studentPath}/solutions/${noteId}${versionNo ? `?versionNo=${versionNo}` : ''}`
    );
  };
  const pick = (pinId: number) => {
    if (openId !== pinId && !state.toggle(pinId)) return;
    requestAnimationFrame(() =>
      document
        .querySelector('[data-testid="pin-marker"][data-selected="true"]')
        ?.scrollIntoView?.({ block: 'center' })
    );
  };

  const box = draft ? (
    <PinComposer
      spot={`${draft.x}:${draft.y}`}
      number={draftNumber}
      studentName={studentName}
      text={state.text}
      save={state.save}
      onText={state.setText}
      onCancel={state.close}
      onSubmit={state.submit}
    />
  ) : opened ? (
    <PinReader
      pin={opened}
      mine={isMine(opened)}
      busy={state.statusBusy}
      onClose={state.close}
      onWithdraw={() => state.setStatus(opened.id, 'HIDDEN')}
    />
  ) : null;

  return (
    <div
      className="flex w-full flex-col items-center px-3 pt-3 pb-35 lg:px-10 lg:pt-6 lg:pb-25"
      data-testid="teacher-solution-screen"
    >
      <ScreenState
        status={
          forbidden
            ? 'forbidden'
            : detail.isError
              ? 'error'
              : detail.isPending
                ? 'loading'
                : 'ready'
        }
        error={{ onRetry: () => detail.refetch() }}
        forbidden={{
          title: '같은 방의 학생 노트만 볼 수 있어요',
          description: '학생 현황에서 다시 골라 주세요',
          action: home,
          variant: 'page',
          // 시안 t-solnote 막힌 화면: 390 에서 제목이 한 줄(22px, 안여백 24).
          className: 'w-full px-6 lg:px-8 [&>h3]:text-odok-ptitle-sm',
        }}
      >
        {data && (
          <div className="flex w-full max-w-190 min-w-0 flex-col gap-3 lg:gap-3.5">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-odok-bar-title-lg lg:text-odok-ptitle-sm font-odok-heavy leading-odok-title tracking-odok-title text-text-main break-words">
                {data.title} 풀이
              </h1>
              <small className="font-caption-heading text-text-sub1">
                {old
                  ? `고치기 전 풀이 · ${submittedLabel(version?.createdAt ?? data.submittedAt)} 제출`
                  : data.currentVersionNo > 1
                    ? `${submittedLabel(version?.createdAt ?? data.submittedAt)} 고쳐 냄`
                    : `${submittedLabel(data.submittedAt)} 제출`}
              </small>
              <Link
                href={studentPath}
                className="font-body2-heading text-text-main min-h-touch-min inline-flex items-center underline underline-offset-4"
              >
                학생 상세 ›
              </Link>
              {chip && (
                <span
                  data-testid="teacher-pin-chip"
                  className="rounded-pill font-caption-heading min-h-badge-min bg-orange-1 text-orange-11 inline-flex items-center px-3"
                >
                  {chip}
                </span>
              )}
              {old && (
                <HeadButton onClick={() => goVersion()}>
                  지금 풀이 보기
                </HeadButton>
              )}
              {older && (
                <HeadButton onClick={() => goVersion(older.versionNo)}>
                  고치기 전 풀이에 남은 핀 {older.pinCount}개 보기
                </HeadButton>
              )}
            </header>

            <section
              aria-label="문제"
              className="border-line-line1 rounded-card flex flex-col gap-2 border bg-white p-4 lg:px-6 lg:py-5"
            >
              <h2 className="font-body2-heading text-text-main">
                {data.question.number
                  ? `${data.question.number}번 문제`
                  : '문제'}
              </h2>
              <QuestionBody
                number={null}
                text={data.question.text ?? ''}
                imageUrl={data.question.imageUrl}
                imageAlt={`${data.title} 문제`}
                imageErrorHint=""
              />
              {choiceLine(data.question.choices) && (
                <p className="font-body2-normal text-text-main whitespace-pre-wrap">
                  {choiceLine(data.question.choices)}
                </p>
              )}
              <div className="gap-inline-gap flex flex-wrap">
                {data.submittedAnswer && (
                  <span className="rounded-pill font-caption-heading min-h-badge-min bg-orange-1 text-orange-11 inline-flex items-center px-3">
                    제출 답 {answerLabel(data.submittedAnswer)}
                  </span>
                )}
                {data.correct !== null && (
                  <span
                    className={cn(
                      'rounded-pill font-caption-heading min-h-badge-min inline-flex items-center px-3',
                      data.correct
                        ? 'bg-system-success-alt text-system-success-text'
                        : 'bg-orange-1 text-orange-11'
                    )}
                  >
                    {data.correct ? '맞았어요' : '틀렸어요'}
                  </span>
                )}
              </div>
            </section>

            {pinQuery.isError && (
              <div
                role="alert"
                className={NOTE}
              >
                핀을 불러오지 못했어요
                <Button
                  type="button"
                  variant="outlined"
                  size="small"
                  className="min-h-touch-min"
                  onClick={() => pinQuery.refetch()}
                >
                  다시 불러오기
                </Button>
              </div>
            )}
            {state.movedFrom !== null && (
              <div
                role="status"
                className={NOTE}
              >
                쓰는 동안 학생이 풀이를 고쳤어요. 이 핀은 고치기 전 풀이에
                남았어요.
                <Button
                  type="button"
                  variant="outlined"
                  size="small"
                  className="min-h-touch-min"
                  onClick={() => goVersion(state.movedFrom!)}
                >
                  고치기 전 풀이 보기
                </Button>
              </div>
            )}

            {noPaper ? (
              <div className="border-line-line1 rounded-card flex flex-col items-center gap-3 border bg-white px-6 py-8 text-center">
                <p className="font-body2-heading text-text-main">
                  풀이 그림이 없어요.
                  <span className="font-body2-normal text-text-sub1 mt-1 block">
                    핀은 풀이 그림 위에만 꽂을 수 있어요.
                  </span>
                </p>
                <Button
                  asChild
                  size="small"
                >
                  <Link href={studentPath}>학생 상세에서 피드백 남기기</Link>
                </Button>
              </div>
            ) : (
              <TeacherSolutionPaper
                key={viewed}
                src={png}
                underlay={
                  <PaperUnderlay
                    strokesUrl={version?.strokesUrl}
                    photos={data.paperPhotos}
                  />
                }
                alt={old ? '고치기 전 풀이' : `${studentName} 학생이 낸 풀이`}
                pins={shown}
                numbers={numbers}
                openId={openId}
                draft={draft}
                draftNumber={draftNumber}
                box={box}
                boxLabel={
                  draft
                    ? `핀 ${draftNumber} 쓰기`
                    : opened?.authorKind === 'AI'
                      ? 'AI 핀'
                      : `핀 ${numbers.get(openId ?? 0) ?? ''}`
                }
                onPlace={canPlace ? state.place : undefined}
                onToggle={state.toggle}
                onBroken={() => setBroken(png)}
              />
            )}

            {canPlace && !draft && all.length === 0 && (
              <p className="font-body2-normal text-text-main">
                그림을 눌러 핀을 꽂아 보세요
              </p>
            )}
            {all.length > 0 && (
              <TeacherPinList
                pins={all}
                numbers={numbers}
                openId={openId}
                isMine={isMine}
                failure={state.failure}
                busy={state.statusBusy}
                onPick={noPaper ? undefined : pick}
                onStatus={state.setStatus}
              />
            )}
          </div>
        )}
      </ScreenState>
    </div>
  );
};
