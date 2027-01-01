'use client';

import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import Link from 'next/link';

import { shellRepository } from '@/entities/shell';
import { StudentGate } from '@/features/app-shell/components/student-gate';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { programDayLearningRepository } from '@/features/mvp-h-program/api/program-day-learning.repository';
import { usePrefetchContinueSolve } from '@/features/mvp-h-program/hooks/use-prefetch-continue-solve';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';
import {
  challengeAssignments,
  continueSolveHref,
  dayItemHref,
  dayTopic,
  solveHrefOf,
} from '@/features/mvp-h-slice3/model/program-progress';
import type { ProgramDay } from '@/features/mvp-h-slice3/model/types';
import { useTeacherMaterials } from '@/features/open-challenge/hooks/use-teacher-materials';
import { noteRewardText } from '@/features/unit-note/model/note-save-reward';
import { useMemberSwitchCount } from '@/providers/session/hooks/use-member-switch-count';
import { useSession } from '@/providers/session/session-context';
import type { Stroke } from '@/shared/components/drawing';
import { InkTooLargeError } from '@/shared/components/drawing/utils/export-image';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { withTeacherTitle } from '@/shared/lib/teacher-title';

import {
  PHOTO_NOT_READY,
  PHOTO_UNREAD_SUBMIT,
  useDayNotePhotos,
} from '../hooks/use-day-note-photos';
import {
  DayAlreadySubmittedError,
  useDayNoteSubmit,
} from '../hooks/use-day-note-submit';
import { markSentStrokes } from '../lib/sent-strokes';
import { NoteWorkPane } from './note-work-pane';
import {
  MATERIAL_ANCHOR_LABEL,
  MATERIAL_TAG_PREFIX,
  MAX_PINS,
  type MaterialPin,
  type MaterialTab,
  ProgramMaterialPane,
} from './program-material-pane';
import { pickTeacherMaterials } from './program-teacher-materials';

const SPLIT_MIN = 30;
const SPLIT_MAX = 60;
const SPLIT_DEFAULT = 46;
const SPLIT_KEY_STEP = 2;
const SPLIT_STORAGE_KEY = 'odk.p58.vw';
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const clampSplit = (value: number) =>
  Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, Math.round(value)));

const readSplit = () => {
  try {
    const saved = Number(window.localStorage.getItem(SPLIT_STORAGE_KEY));
    return Number.isFinite(saved) && saved > 0
      ? clampSplit(saved)
      : SPLIT_DEFAULT;
  } catch {
    return SPLIT_DEFAULT;
  }
};

/** 2026-11-20 → "11/20 금". 날짜를 모르면 null. */
export const formatDayDate = (date: string | null) => {
  const match = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  if (!match) return null;
  const weekday = WEEKDAYS[new Date(date + 'T00:00:00').getDay()];
  return `${Number(match[2])}/${Number(match[3])} ${weekday}`;
};

export const ProgramDayWorkspace = ({ dayNo }: { dayNo: number }) => (
  <DayWorkspace
    key={useMemberSwitchCount()}
    dayNo={dayNo}
  />
);

const DayWorkspace = ({ dayNo }: { dayNo: number }) => {
  const load = useCallback(() => slice3Repository.programDay(dayNo), [dayNo]);
  const resource = useSlice3Resource(load);
  const track = useShellTrackQuery(true).data?.track;
  const day = resource.data;

  const teacherQuery = useTeacherMaterials();
  // 일차를 읽기 전에는 날짜를 몰라 줄이 바뀌어 보이므로 비워 둔다.
  const teacherItems = day
    ? pickTeacherMaterials(teacherQuery.data, day.date ?? null)
    : [];
  const [tab, setTab] = useState<MaterialTab>('book');
  const [mobileView, setMobileView] = useState<'note' | 'ref'>('note');
  const [pins, setPins] = useState<MaterialPin[]>([]);
  const pinSeq = useRef(0);
  const [nextDay, setNextDay] = useState<ProgramDay | null>(null);
  const [allDays, setAllDays] = useState<ProgramDay[]>([]);
  const [nextTitle, setNextTitle] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [photos, setPhotos] = useState<
    Partial<Record<'book' | 'print', string>>
  >({});
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const { submit: submitNote, consentDialog } = useDayNoteSubmit();
  const [message, setMessage] = useState('');
  // 노트 도구의 '종이 노트 찍기'로 찍은 사진. 제출물에 모두 담는다(자료 칸에서 올린 교재·프린트 사진은 담지 않는다).
  // 제출 전까지 이 기기에 계정·일차별로 남긴다.
  const memberId = useSession().member?.id;
  const notePhotos = useDayNotePhotos(
    memberId != null ? `p58-day-photos:${memberId}:${dayNo}` : undefined,
    setMessage
  );
  const [submitting, setSubmitting] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [reward, setReward] = useState<{ exp: number; text: string } | null>(
    null
  );
  const [split, setSplit] = useState(SPLIT_DEFAULT);
  const gridRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => setSplit(readSplit()), []);
  // 손잡이로 바뀌는 자료 칸 폭은 CSS 변수 하나로만 전한다(그리드가 읽는다).
  useEffect(() => {
    gridRef.current?.style.setProperty('--p58-vw', `${split}%`);
  }, [split]);
  useEffect(
    () => () =>
      Object.values(photosRef.current).forEach(
        (url) => url && URL.revokeObjectURL(url)
      ),
    []
  );

  const applySplit = (next: number) => {
    const value = clampSplit(next);
    setSplit(value);
    try {
      window.localStorage.setItem(SPLIT_STORAGE_KEY, String(value));
    } catch {
      /* 저장소가 막혀도 이 화면에서는 그대로 쓴다 */
    }
  };
  const onSplitKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') applySplit(split - SPLIT_KEY_STEP);
    else if (event.key === 'ArrowRight') applySplit(split + SPLIT_KEY_STEP);
    else return;
    event.preventDefault();
  };
  const onSplitMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !gridRef.current) return;
    const rect = gridRef.current.getBoundingClientRect();
    if (rect.width > 0)
      applySplit(((event.clientX - rect.left) / rect.width) * 100);
  };

  const addPhoto = (target: 'book' | 'print', file: File) =>
    setPhotos((current) => {
      const previous = current[target];
      if (previous) URL.revokeObjectURL(previous);
      return { ...current, [target]: URL.createObjectURL(file) };
    });

  const submit = async () => {
    if (!day) return;
    const pinned = pins
      .map((pin) => `${MATERIAL_ANCHOR_LABEL[pin.tab]}: ${pin.text}`)
      .slice(0, MAX_PINS);
    // A153: 시안(p58-day #sub)은 참고 위치를 붙이지 않아도 제출된다. 서버는 위치 1개 이상을 요구하므로
    // 붙인 것이 없으면 오늘 학습 제목을 기본 위치로 보낸다. 못 내는 이유는 버튼 바로 옆에 보인다.
    const referenceAnchors =
      pinned.length > 0 ? pinned : [day.title.slice(0, 100)];
    setSubmitting(true);
    setMessage('');
    try {
      const { files, warn, removeSent } = await notePhotos.read();
      if (warn) {
        setMessage(PHOTO_UNREAD_SUBMIT);
        return;
      }
      if (strokes.length === 0 && files.length === 0) {
        setMessage('노트에 선을 먼저 그어 주세요. 그린 뒤 제출할 수 있어요.');
        return;
      }
      const granted = await submitNote({
        dayNo,
        noteBody: `손필기 개념노트 · ${day.title}`,
        referenceAnchors,
        strokes,
        photos: files,
      });
      if (memberId != null)
        markSentStrokes(`p58-day:${memberId}:${dayNo}`, strokes);
      // 서버가 받았다고 확인된 뒤에만, 낸 사진만 이 기기에서 지운다.
      if ((await removeSent()) > 0)
        setMessage(
          '제출하는 동안 붙인 사진은 함께 내지 않았어요. 이 기기에 쓴 필기 보기에서 확인할 수 있어요.'
        );
      await resource.reload();
      const rewardText = noteRewardText(granted);
      setReward(
        rewardText ? { exp: granted?.exp ?? 0, text: rewardText } : null
      );
      setDoneOpen(true);
      // 담당 선생님 이름: 이 일차가 묶인 스터디룸(learning-context) → 교무실 머리 카드 요약(teacherName).
      void programDayLearningRepository
        .getLearningContext(dayNo)
        .then((context) =>
          shellRepository.getOfficeSummary(context.studyRoomId)
        )
        .then((summary) => setTeacherName(summary.teacherName ?? ''))
        .catch(() => setTeacherName(''));
      // 다음 일차 칸: 진행표 목록에서 이어지는 날을 찾고, 그 날의 학습 대상 제목을 읽는다.
      void slice3Repository
        .programDays()
        .then(async (days) => {
          setAllDays(days);
          const next =
            days
              .filter((item) => item.dayNo > dayNo)
              .sort((a, b) => a.dayNo - b.dayNo)[0] ?? null;
          setNextDay(next);
          setNextTitle(next ? dayTopic(next) : '');
          // 서버는 영상이 열리지 않은 날의 학습 대상을 409 로 거절한다(AC-34). 안 열린 다음 날은 묻지 않는다.
          if (!next || next.videoUnlocked !== true) return;
          const target = await programDayLearningRepository
            .getLearningTarget(next.dayNo)
            .catch(() => null);
          if (target?.lessonTitle) setNextTitle(target.lessonTitle);
        })
        .catch(() => setNextDay(null));
    } catch (error) {
      if (error instanceof DayAlreadySubmittedError) {
        setMessage(error.message);
        await resource.reload();
        return;
      }
      setMessage(
        error instanceof InkTooLargeError ||
          (error instanceof Error && error.message === PHOTO_NOT_READY)
          ? error.message
          : '개념노트를 제출하지 못했어요. 쓴 내용은 이 화면에 남아 있어요.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const dateLabel = formatDayDate(day?.date ?? null);
  const kicker = [
    `${dayNo}일차`,
    dateLabel,
    day?.status === 'OPEN' ? '오늘 과제' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  // 시안 p58-day Shell.mount sub: 상단 바 '58일 진행' 아래 '22일차 · 11/20 금'.
  useShellSub([`${dayNo}일차`, dateLabel].filter(Boolean).join(' · '));
  // 시안 p58-day 큰 제목 '부정적분의 뜻 · 개념노트 1쪽': 진행표 제목이 '12일차' 뿐이면 그 일차 학습 대상(차시) 이름을 쓴다.
  const [unitTitle, setUnitTitle] = useState('');
  // 서버는 영상이 열리기 전(제출 전)의 일차에 학습 대상을 409 로 거절한다(AC-34). 열리지 않은 날은 부르지 않는다.
  const videoUnlocked = day?.videoUnlocked === true;
  useEffect(() => {
    if (!videoUnlocked) return undefined;
    let alive = true;
    void programDayLearningRepository
      .getLearningTarget(dayNo)
      .then((target) => {
        if (alive) setUnitTitle(target?.lessonTitle ?? '');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [dayNo, videoUnlocked]);
  const named = day && !/^\d+일차$/.test(day.title.trim()) ? day.title : '';
  const topic = named || unitTitle ? `${named || unitTitle} · ` : '';
  const title = `${topic}개념노트 1쪽`;
  const statusLine = resource.loading
    ? '오늘 할 일을 불러오는 중이에요.'
    : resource.error || !day
      ? '이 진행일을 열 수 없어요. 진행표에서 열 수 있는 날을 확인해 주세요.'
      : null;
  const noteVisibleOnMobile = mobileView === 'note';
  /** 시안 p58-day: 완료 창의 '다음: 유형 연습'·'이어서 풀기' 는 어느 일차에서도 같은 규칙의 풀이 화면 한 곳으로 간다(continueSolveHref). */
  const nextHref = continueSolveHref(day, allDays);
  // 접근 검사(아래 막힘 화면)를 통과한 58일 학생에게만 풀이 화면 조회를 미리 받아 둔다. 무료·1:1 사용자나 트랙을 아직 모를 때는 받지 않는다.
  const accessible = track !== undefined && track !== 'FREE' && track !== 'ONE';
  usePrefetchContinueSolve(accessible ? nextHref : null);
  const solveHref = solveHrefOf(day);
  const solveCount = challengeAssignments(day).length;

  // 시안 _shell.js:97: 58일 학생이 아니면(무료·1:1) 막힘 화면만 보이고 일차 본문은 그리지 않는다(R16-07).
  if (track === 'FREE' || track === 'ONE') return <StudentGate kind="unpaid" />;

  return (
    <main
      data-testid="mvp-h-slice3-page"
      data-odok-white
      className="shell:px-7 shell:pt-5 shell:pb-7 px-3 pt-3 pb-4"
    >
      <div
        ref={gridRef}
        className="shell:grid shell:h-[calc(100vh-var(--spacing-odok-topbar-height)-3rem)] shell:min-h-155 shell:grid-cols-[minmax(0,var(--p58-vw))_calc(var(--spacing)*2.5)_minmax(0,1fr)] shell:gap-0 flex flex-col gap-3"
      >
        <ProgramMaterialPane
          kicker={kicker}
          title={title}
          tab={tab}
          onTabChange={setTab}
          photos={photos}
          onPhoto={addPhoto}
          pins={pins}
          onAddPin={(key, text) =>
            setPins((current) =>
              current.length >= MAX_PINS
                ? current
                : [...current, { id: (pinSeq.current += 1), tab: key, text }]
            )
          }
          onRemovePin={(id) =>
            setPins((current) => current.filter((pin) => pin.id !== id))
          }
          referenceAnchors={day?.referenceAnchors ?? []}
          teacherMaterials={{
            items: teacherItems,
            loading: teacherQuery.isLoading,
            error: teacherQuery.isError,
            onRetry: () => void teacherQuery.refetch(),
            onAttach: (item) =>
              setPins((current) =>
                current.length >= MAX_PINS ||
                current.some((pin) => pin.materialId === item.id)
                  ? current
                  : [
                      ...current,
                      {
                        id: (pinSeq.current += 1),
                        tab: 'book',
                        text: item.title,
                        materialId: item.id,
                        thumb: item.thumb ?? undefined,
                      },
                    ]
              ),
          }}
          videoUnlocked={day?.videoUnlocked ?? false}
          assignments={day?.assignments ?? []}
          dayNo={dayNo}
          chapHiddenOnMobile={noteVisibleOnMobile}
          statusLine={statusLine}
        />
        <div
          className="mseg border-line-line1 bg-gray-1 shell:hidden flex rounded-xl border p-1"
          role="tablist"
          aria-label="모바일 보기 전환"
        >
          {(
            [
              ['note', '개념노트 쓰기'],
              ['ref', '자료에서 붙일 곳'],
            ] as const
          ).map(([key, label]) => (
            <Button
              variant="unstyled"
              size="none"
              key={key}
              type="button"
              role="tab"
              aria-selected={mobileView === key}
              onClick={() => setMobileView(key)}
              className={cn(
                'font-body2-heading min-h-11 flex-1 rounded-lg border-0',
                mobileView === key
                  ? 'text-gray-12 bg-white shadow-sm'
                  : 'text-gray-7'
              )}
            >
              {label}
            </Button>
          ))}
        </div>
        <div
          data-testid="p58-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="자료·노트 너비 조절"
          aria-valuemin={SPLIT_MIN}
          aria-valuemax={SPLIT_MAX}
          aria-valuenow={split}
          tabIndex={0}
          onKeyDown={onSplitKey}
          onPointerDown={(event) => {
            draggingRef.current = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerMove={onSplitMove}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="group shell:flex hidden cursor-col-resize items-center justify-center"
        >
          <span className="bg-gray-4 group-hover:bg-orange-7 group-focus-visible:bg-orange-7 h-11 w-1 rounded-full" />
        </div>
        <NoteWorkPane
          dayNo={dayNo}
          label={`${dayNo}일차`}
          onStrokesChange={setStrokes}
          onSubmit={submit}
          notice={message}
          submitting={submitting}
          submitted={day?.submitted ?? false}
          ready={Boolean(day)}
          tags={pins.map((pin) => ({
            id: pin.id,
            label: `${MATERIAL_TAG_PREFIX[pin.tab]} ${pin.text}`,
            thumb: pin.thumb,
          }))}
          onTagClick={(id) => {
            const pin = pins.find((item) => item.id === id);
            if (pin) {
              setTab(pin.tab);
              setMobileView('ref');
            }
          }}
          onCamera={(file) => {
            addPhoto(tab === 'print' ? 'print' : 'book', file);
            // 낸 날에 찍는 사진은 자료 참고용이다. 낼 노트 사진으로 쌓지 않는다.
            if (!day?.submitted) void notePhotos.add(file);
          }}
          photoCount={notePhotos.photos.length}
          localPhotos={notePhotos.photos}
          onClearPhotos={() => void notePhotos.removeAll()}
          submittedImageUrl={day?.handwritingImageUrl}
          oldNotesHref={day ? dayItemHref(day, 'NOTE') : undefined}
          className={cn(
            'max-shell:order-2',
            !noteVisibleOnMobile && 'max-shell:hidden'
          )}
        />
      </div>
      {consentDialog}
      <Dialog
        isOpen={doneOpen}
        onOpenChange={setDoneOpen}
      >
        {/* 시안 .done .bx: 440px 이하, 화면 양옆 여백. max-w-dialog-viewport 가 늘 이겨서 ! 로 덮는다. */}
        <Dialog.Content className="w-11/12 max-w-110! items-center gap-3 p-7 text-center">
          {reward && (
            <span
              className={cn(
                reward.exp > 0
                  ? 'bg-orange-1 text-orange-10 font-body1-heading animate-pop inline-flex h-9 items-center rounded-full px-3.5'
                  : 'text-gray-9 font-body2-normal'
              )}
            >
              {reward.text}
            </span>
          )}
          <Dialog.Title>{dayNo}일차 개념노트 냈어요</Dialog.Title>
          <Dialog.Description className="font-body1-normal text-gray-9">
            {withTeacherTitle(teacherName)}이 오늘 밤 핀으로 봐 줘요.
          </Dialog.Description>
          <Link
            data-testid="p58-next-day"
            href={nextHref}
            className="border-line-line1 flex w-full items-center gap-3 rounded-2xl border p-3 text-left"
          >
            <span
              aria-hidden
              className="bg-gray-2 size-16 shrink-0 rounded-xl"
            />
            <span>
              <b className="font-body1-heading text-gray-12 block">
                {solveHref
                  ? `다음: 유형 연습 ${solveCount}문제`
                  : `다음: ${nextTitle || nextDay?.title || '내일 학습'}`}
              </b>
              <small className="font-label-heading text-gray-7">
                {solveHref
                  ? '풀이 화면으로 가요'
                  : nextDay
                    ? (formatDayDate(nextDay.date) ?? '')
                    : ''}
              </small>
            </span>
          </Link>
          <div className="flex w-full flex-col gap-2">
            <Button
              asChild
              variant="key"
              size="cta"
            >
              <Link
                href={nextHref}
                data-testid="p58-continue-solve"
              >
                이어서 풀기
              </Link>
            </Button>
            <Button
              asChild
              variant="outlined"
              size="cta"
            >
              <Link href={PRIVATE.DASHBOARD.STUDENT}>내 학습으로</Link>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog>
    </main>
  );
};
