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

import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import type { Stroke } from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { NoteWorkPane } from './note-work-pane';
import {
  MATERIAL_ANCHOR_LABEL,
  type MaterialTab,
  ProgramMaterialPane,
} from './program-material-pane';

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

export const ProgramDayWorkspace = ({ dayNo }: { dayNo: number }) => {
  const load = useCallback(() => slice3Repository.programDay(dayNo), [dayNo]);
  const resource = useSlice3Resource(load);
  const day = resource.data;

  const [tab, setTab] = useState<MaterialTab>('book');
  const [mobileView, setMobileView] = useState<'note' | 'ref'>('note');
  const [anchors, setAnchors] = useState<Record<MaterialTab, string>>({
    book: '',
    vid: '',
    print: '',
  });
  const [photos, setPhotos] = useState<
    Partial<Record<'book' | 'print', string>>
  >({});
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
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
    const referenceAnchors = (Object.keys(anchors) as MaterialTab[])
      .map((key) =>
        anchors[key].trim()
          ? `${MATERIAL_ANCHOR_LABEL[key]}: ${anchors[key].trim()}`
          : ''
      )
      .filter(Boolean)
      .slice(0, 4);
    if (strokes.length === 0 || referenceAnchors.length === 0) {
      setMessage('개념노트와 참고 위치를 하나 이상 남겨 주세요.');
      return;
    }
    setSubmitting(true);
    setMessage('');
    try {
      await slice3Repository.submitProgramDay(
        dayNo,
        `손필기 개념노트 · ${day.title}`,
        referenceAnchors
      );
      await resource.reload();
      setDoneOpen(true);
    } catch {
      setMessage(
        '개념노트를 제출하지 못했어요. 쓴 내용은 이 화면에 남아 있어요.'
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
  const topic =
    day && !/^\d+일차$/.test(day.title.trim()) ? `${day.title} · ` : '';
  const title = `${topic}개념노트 1쪽`;
  const statusLine = resource.loading
    ? '오늘 할 일을 불러오는 중이에요.'
    : resource.error || !day
      ? '이 진행일을 열 수 없어요. 진행표에서 열 수 있는 날을 확인해 주세요.'
      : null;
  const noteVisibleOnMobile = mobileView === 'note';

  return (
    <main
      data-testid="mvp-h-slice3-page"
      className="px-3 pt-3 pb-4 shell:px-7 shell:pt-5 shell:pb-7"
    >
      <div
        ref={gridRef}
        className="flex flex-col gap-3 shell:grid shell:h-[calc(100vh-4rem)] shell:min-h-155 shell:grid-cols-[minmax(0,var(--p58-vw))_calc(var(--spacing)*2.5)_minmax(0,1fr)] shell:gap-0"
      >
        <ProgramMaterialPane
          kicker={kicker}
          title={title}
          tab={tab}
          onTabChange={setTab}
          photos={photos}
          onPhoto={addPhoto}
          anchors={anchors}
          onAnchorChange={(key, value) =>
            setAnchors((current) => ({ ...current, [key]: value }))
          }
          referenceAnchors={day?.referenceAnchors ?? []}
          videoUnlocked={day?.videoUnlocked ?? false}
          assignments={day?.assignments ?? []}
          dayNo={dayNo}
          anchorsHiddenOnMobile={noteVisibleOnMobile}
          statusLine={statusLine}
        />
        <div
          className="mseg border-line-line1 bg-gray-1 flex rounded-xl border p-1 shell:hidden"
          role="tablist"
          aria-label="모바일 보기 전환"
        >
          {(
            [
              ['note', '개념노트 쓰기'],
              ['ref', '자료에서 붙일 곳'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mobileView === key}
              onClick={() => setMobileView(key)}
              className={cn(
                'font-body2-heading min-h-11 flex-1 rounded-lg',
                mobileView === key
                  ? 'text-gray-12 bg-white shadow-sm'
                  : 'text-gray-7'
              )}
            >
              {label}
            </button>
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
          className="group hidden cursor-col-resize items-center justify-center shell:flex"
        >
          <span className="bg-gray-4 group-hover:bg-orange-7 group-focus-visible:bg-orange-7 h-11 w-1 rounded-full" />
        </div>
        <NoteWorkPane
          dayNo={dayNo}
          label={`${dayNo}일차`}
          onStrokesChange={setStrokes}
          onSubmit={submit}
          submitting={submitting}
          submitted={day?.submitted ?? false}
          ready={Boolean(day)}
          className={cn(!noteVisibleOnMobile && 'max-shell:hidden')}
        />
      </div>
      {message && (
        <p
          role="alert"
          className="font-body2-heading text-system-warning mt-3"
        >
          {message}
        </p>
      )}
      <Dialog
        isOpen={doneOpen}
        onOpenChange={setDoneOpen}
      >
        <Dialog.Content className="max-w-110 items-center gap-3 p-7 text-center">
          <span className="bg-orange-1 text-orange-10 font-body1-heading inline-flex h-9 items-center rounded-full px-3.5">
            +30 XP
          </span>
          <Dialog.Title>{dayNo}일차 개념노트 냈어요</Dialog.Title>
          <Dialog.Description className="font-body1-normal text-gray-9">
            선생님이 핀으로 봐 줘요.
          </Dialog.Description>
          <div className="flex w-full flex-col gap-2">
            <Button
              asChild
              size="cta"
            >
              <Link href={PRIVATE.DASHBOARD.STUDENT}>내 학습으로</Link>
            </Button>
            <Button
              asChild
              variant="outlined"
              size="cta"
            >
              <Link href="/dashboard/student/program">58일 진행으로</Link>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog>
    </main>
  );
};
