'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import {
  DrawingCanvas,
  type DrawingTool,
  type Stroke,
  useStrokes,
} from '@/shared/components/drawing';
import {
  loadPageStrokes,
  savePageStrokes,
} from '@/shared/components/drawing/model/drawing-storage';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { Eraser, Pencil, Undo2 } from 'lucide-react';

/** 시안 p58-day.html 의 색 3개(남색·주황·파랑). 값은 그림 도구의 색 목록이지 화면 색이 아니다. */
const PEN_COLORS = [
  { value: '#1d2a52', label: '남색', swatch: 'bg-gray-12' },
  { value: '#e24a1b', label: '주황', swatch: 'bg-orange-7' },
  { value: '#2c7be5', label: '파랑', swatch: 'bg-blue-500' },
] as const;
const PEN_SIZE = 3;
const ERASER_SIZE = 18;
const AUTOSAVE_DEBOUNCE_MS = 800;

type NoteWorkPaneProps = {
  dayNo: number;
  /** 날짜·일차 한 줄. 예: 22일차 */
  label: string;
  onStrokesChange: (strokes: Stroke[]) => void;
  onSubmit: () => void;
  submitting: boolean;
  submitted: boolean;
  /** 오늘 날을 아직 못 읽었으면(불러오는 중·오류) 틀만 두고 제출을 막는다. */
  ready: boolean;
  className?: string;
};

export const NoteWorkPane = ({
  dayNo,
  label,
  onStrokesChange,
  onSubmit,
  submitting,
  submitted,
  ready,
  className,
}: NoteWorkPaneProps) => {
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [color, setColor] = useState<string>(PEN_COLORS[0].value);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const restoredRef = useRef(false);
  const persistKey = `p58-day:${dayNo}`;
  const { strokes, addStroke, eraseStrokes, undo, canUndo, setStrokes } =
    useStrokes();

  useEffect(() => onStrokesChange(strokes), [strokes, onStrokesChange]);

  // 열 때 이 기기에 남긴 판을 한 번 이어 쓴다.
  useEffect(() => {
    let alive = true;
    void loadPageStrokes(persistKey, 0).then((saved) => {
      if (!alive) return;
      restoredRef.current = true;
      if (saved.length > 0) setStrokes(saved);
    });
    return () => {
      alive = false;
    };
  }, [persistKey, setStrokes]);

  // 획이 바뀌면 이 기기에 자동 저장한다.
  useEffect(() => {
    if (!restoredRef.current) return;
    const timer = window.setTimeout(() => {
      void savePageStrokes(persistKey, 0, strokes).then(() =>
        setSavedAt(
          new Date().toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          })
        )
      );
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [persistKey, strokes]);

  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0)
        setSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <section
      aria-label="내 개념노트"
      data-testid="p58-work-surface"
      className={cn(
        'border-line-line1 rounded-section flex min-h-0 flex-col overflow-hidden border bg-white',
        className
      )}
    >
      <div
        role="toolbar"
        aria-label="필기 도구"
        className="border-gray-2 flex items-center gap-1.5 border-b p-3"
      >
        <p className="font-body1-heading text-gray-12 mr-auto max-shell:hidden">
          내 개념노트
          <small className="font-label-heading text-gray-7 ml-1.5">
            {label} · 1쪽째
          </small>
        </p>
        <ToolButton
          active={tool === 'pen'}
          label="펜"
          onClick={() => setTool('pen')}
        >
          <Pencil size={20} />
        </ToolButton>
        <ToolButton
          active={tool === 'eraser'}
          label="지우개"
          onClick={() => setTool('eraser')}
        >
          <Eraser size={20} />
        </ToolButton>
        <ToolButton
          active={false}
          label="되돌리기"
          disabled={!canUndo}
          onClick={undo}
        >
          <Undo2 size={20} />
        </ToolButton>
        {PEN_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-label={`${c.label} 펜`}
            aria-pressed={tool === 'pen' && color === c.value}
            onClick={() => {
              setColor(c.value);
              setTool('pen');
            }}
            className="flex size-11 items-center justify-center rounded-full"
          >
            <span
              className={cn(
                'size-6 rounded-full border-2 border-white',
                c.swatch,
                tool === 'pen' && color === c.value
                  ? 'ring-gray-12 ring-2'
                  : 'ring-line-line1 ring-1'
              )}
            />
          </button>
        ))}
      </div>
      <div
        ref={surfaceRef}
        data-drawing-surface
        data-testid="solution-drawing-surface"
        className="bg-orange-1 relative min-h-96 flex-1 overflow-hidden max-shell:h-140 max-shell:flex-none"
      >
        {strokes.length === 0 && (
          <p
            className="font-caption-normal text-gray-6 pointer-events-none absolute inset-0 flex items-center justify-center"
            aria-hidden
          >
            펜슬로 개념노트를 써 보세요
          </p>
        )}
        {size.width > 0 && (
          <DrawingCanvas
            strokes={strokes}
            tool={tool}
            color={color}
            size={tool === 'eraser' ? ERASER_SIZE : PEN_SIZE}
            pageSize={size}
            onStrokeAdd={addStroke}
            onStrokeErase={eraseStrokes}
          />
        )}
      </div>
      <div className="border-gray-2 flex flex-wrap items-center gap-2.5 border-t p-3">
        <span
          className="font-label-heading text-gray-7 mr-auto flex items-center gap-1.5"
          aria-live="polite"
        >
          <i className="bg-system-success size-2 rounded-full" />
          자동 저장 · {savedAt ?? '쓰면 바로'}
        </span>
        <Button
          asChild
          variant="outlined"
          size="cta"
        >
          <Link href={PRIVATE.DASHBOARD.UNIT_NOTES}>예전 노트 보기</Link>
        </Button>
        <Button
          size="cta"
          isLoading={submitting}
          onClick={onSubmit}
          disabled={submitted || !ready}
        >
          {submitted ? '개념노트 냈어요' : '개념노트 제출'}
        </Button>
      </div>
    </section>
  );
};

const ToolButton = ({
  active,
  label,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      'flex size-11 items-center justify-center rounded-xl transition-colors disabled:opacity-30',
      active ? 'bg-gray-12 text-white' : 'text-gray-9 hover:bg-gray-1'
    )}
  >
    {children}
  </button>
);
