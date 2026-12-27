'use client';

import { useEffect, useRef } from 'react';

import {
  AiConsentPrompt,
  useGenerateConceptNoteComment,
} from '@/features/concept-note-comment';
import { PinMarker } from '@/features/note-pin/ui/pin-marker';
import {
  closeAiPin,
  toggleAiPin,
  useAiPinOpen,
} from '@/features/unit-note/lib/ai-pin-store';
import { hasModalLayer } from '@/features/unit-note/lib/has-modal-layer';
import { useFingerWrite } from '@/shared/components/drawing/model/use-finger-write';
import { Button } from '@/shared/components/ui/button';

import { type AiPinState, useAiPinState } from './note-ai-state';

type Point = { x: number; y: number };

/** AI 코멘트에는 종이 위 좌표가 없다. 모서리 가운데 선생님 핀이 없는 첫 자리에 늘 세운다. */
const CORNERS: Point[] = [
  { x: 0.92, y: 0.08 },
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
  { x: 0.5, y: 0.08 },
];

export const aiPinSpot = (taken: Point[]) =>
  CORNERS.find((spot) =>
    taken.every(
      (pin) => Math.abs(pin.x - spot.x) > 0.14 || Math.abs(pin.y - spot.y) > 0.1
    )
  ) ?? CORNERS[0]!;

const SECTIONS = [
  ['strengths', '잘한 점'],
  ['improvements', '보충이 필요한 점'],
  ['references', '참고 사항'],
] as const;

/** 말풍선보다 위에 열린 것(사진 확대·모달 창·쪽 메뉴·휴대폰의 쪽 목록 시트). Esc 는 그쪽이 먼저다. */
const hasUpperLayer = () =>
  hasModalLayer() ||
  document.querySelector('[data-testid=note-page-menu]') !== null ||
  (window.innerWidth < 1024 &&
    document.querySelector('[data-testid=note-page-list]') !== null);

const Bubble = ({
  pageId,
  spot,
  state,
}: {
  pageId: number;
  spot: Point;
  state: AiPinState;
}) => {
  const ref = useRef<HTMLElement>(null);
  const generate = useGenerateConceptNoteComment();
  const { fingerWrite } = useFingerWrite();
  // Esc 는 말풍선부터 닫는다(전체 화면은 그대로). 종이에 쓰기 시작해도 비켜 준다.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || hasUpperLayer()) return;
      event.stopPropagation();
      closeAiPin();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && !fingerWrite) return;
      const target = event.target as Element;
      if (target.closest?.('canvas[data-drawing-surface]')) closeAiPin();
    };
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown, true);
    };
  }, [fingerWrite]);
  // 머리 칩으로 열었을 때 종이가 화면 밖이면 말풍선이 보이는 데까지만 내린다.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [state.status]);
  return (
    <aside
      ref={ref}
      data-testid="note-ai-bubble"
      aria-label="AI 코멘트"
      onClick={(event) => event.stopPropagation()}
      style={
        spot.y > 0.5
          ? { bottom: `calc(${(1 - spot.y) * 100}% + 1.5rem)` }
          : { top: `calc(${spot.y * 100}% + 1.5rem)` }
      }
      className="rounded-card shadow-popover p-card-pad gap-inline-gap border-ai-mark max-shell:max-h-[34dvh] max-shell:right-14 max-shell:w-[min(calc(100%-4rem),20rem)] absolute right-2 z-20 flex max-h-[min(45dvh,22rem)] w-[min(calc(100%-1rem),20rem)] scroll-mt-20 scroll-mb-28 flex-col overflow-hidden border-2 bg-white"
    >
      <div className="flex shrink-0 items-center justify-between">
        <strong className="font-caption-heading text-ai-mark">
          AI 코멘트 · 선생님 첨삭이 아니에요
        </strong>
        <Button
          type="button"
          variant="ghost"
          size="compact"
          onClick={closeAiPin}
        >
          닫기
        </Button>
      </div>
      {/* 긴 코멘트는 아래 칸만 넘긴다. 머리의 '닫기'는 늘 보인다. */}
      <div
        data-testid="note-ai-bubble-body"
        className="gap-inline-gap flex min-h-0 flex-col overflow-y-auto overscroll-contain"
      >
        {state.status === 'off' ? (
          <AiConsentPrompt />
        ) : state.status === 'ready' ? (
          <>
            <p className="font-body2-heading text-text-main">
              {state.comment.summary}
            </p>
            {SECTIONS.map(
              ([key, label]) =>
                state.comment[key].length > 0 && (
                  <div key={key}>
                    <h3 className="font-caption-heading text-gray-11">
                      {label}
                    </h3>
                    <ul className="font-body2-normal text-text-main list-disc pl-4">
                      {state.comment[key].map((body, index) => (
                        <li key={index}>{body}</li>
                      ))}
                    </ul>
                  </div>
                )
            )}
          </>
        ) : (
          <>
            <p
              role="status"
              className="font-body2-normal text-text-main"
            >
              {state.message}
            </p>
            {state.quota && (
              <p className="font-caption-normal text-gray-9">{state.quota}</p>
            )}
            {state.reload && (
              <Button
                type="button"
                variant="outlined"
                size="compact"
                className="min-h-touch-min shrink-0 self-start"
                onClick={state.reload}
              >
                다시 불러오기
              </Button>
            )}
            {state.status !== 'reading' && state.quota && (
              <Button
                type="button"
                variant="outlined"
                size="compact"
                className="min-h-touch-min shrink-0 self-start"
                disabled={state.status === 'locked'}
                onClick={() =>
                  generate.mutate({ pageId, versionId: state.versionId })
                }
              >
                {state.status === 'retry'
                  ? 'AI 코멘트 다시 요청'
                  : 'AI 코멘트 요청'}
              </Button>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

/**
 * 종이 위 AI 핀(시안 note-view.html .pin2.a)과 그 자리 말풍선. 학생 노트에서만 쓴다.
 * 핀은 코멘트가 준비됐을 때만 서고, 다른 상태는 머리 칩이 같은 말풍선을 연다.
 */
export const NoteAiPin = ({
  pageId,
  nodeId,
  hidden,
  taken,
  drawThrough,
}: {
  pageId: number;
  nodeId?: number;
  /** '핀 표시 끄기' */
  hidden?: boolean;
  /** 선생님 핀 자리 */
  taken: Point[];
  /** 그 자리에서 쓰는 종이: 핀 위에서 시작한 획도 필기가 된다. */
  drawThrough?: boolean;
}) => {
  const state = useAiPinState(pageId, true, nodeId);
  const open = useAiPinOpen(pageId);
  // 다른 쪽으로 갔다가 돌아오면 닫힌 채로 보인다.
  useEffect(() => closeAiPin, [pageId]);
  if (!state || (hidden && state.status === 'ready')) return null;
  const spot = aiPinSpot(taken);
  return (
    <>
      {state.status === 'ready' && (
        <PinMarker
          index={0}
          x={spot.x}
          y={spot.y}
          kind="AI"
          resolved={false}
          selected={open}
          drawThrough={drawThrough}
          onClick={() => toggleAiPin(pageId)}
        />
      )}
      {open && (
        <Bubble
          pageId={pageId}
          spot={spot}
          state={state}
        />
      )}
    </>
  );
};
