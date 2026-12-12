'use client';

import { useEffect, useRef, useState } from 'react';

import { useRenameUnitNote } from '@/features/unit-note/hooks/use-unit-note-query';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

export const NOTE_TITLE_MAX = 80;
const SAVE_DELAY_MS = 800;

type NoteTitleProps = {
  nodeId: number;
  /** 서버에 저장된 제목. 없으면(null) 기본 제목(단원 이름 + 개념노트). */
  saved: string | null;
  fallback: string;
  className?: string;
};

/**
 * 노트 제목(시안 note-view.html:100 `h1 contenteditable`, A124): 눌러서 바로 고쳐 쓰면 잠깐 뒤 자동 저장하고,
 * 바깥을 누르면 바로 저장한다. 80자까지(E-NWR-3). Esc 나 '되돌리기'는 마지막으로 저장한 제목으로 돌린다.
 * 비우면 단원 이름으로 돌아간다.
 */
export const NoteTitle = ({
  nodeId,
  saved,
  fallback,
  className,
}: NoteTitleProps) => {
  const rename = useRenameUnitNote(nodeId);
  const current = saved ?? fallback;
  const [draft, setDraft] = useState(current);
  const [failed, setFailed] = useState(false);
  const lastSaved = useRef(current);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 서버 값이 바뀌어 들어오면(다른 기기·저장 응답) 쓰는 중이 아닐 때만 따라간다.
  useEffect(() => {
    if (draft === lastSaved.current) setDraft(current);
    lastSaved.current = current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const save = (value: string) => {
    if (timer.current) clearTimeout(timer.current);
    const next = value.trim() === '' ? fallback : value.trim();
    if (next === lastSaved.current) return;
    rename.mutate(next === fallback ? '' : next, {
      onSuccess: () => {
        lastSaved.current = next;
        setFailed(false);
      },
      onError: () => setFailed(true),
    });
  };
  const change = (value: string) => {
    setDraft(value.slice(0, NOTE_TITLE_MAX));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => save(value.slice(0, NOTE_TITLE_MAX)),
      SAVE_DELAY_MS
    );
  };
  const undo = () => {
    if (timer.current) clearTimeout(timer.current);
    setDraft(lastSaved.current);
    setFailed(false);
  };
  const dirty = draft.trim() !== lastSaved.current;

  return (
    <h1
      className={cn('flex min-w-0 flex-wrap items-center gap-x-2', className)}
    >
      <input
        aria-label="노트 제목"
        data-testid="note-title-input"
        value={draft}
        maxLength={NOTE_TITLE_MAX}
        onChange={(event) => change(event.target.value)}
        onBlur={() => save(draft)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            event.stopPropagation();
            undo();
          }
        }}
        className="hover:border-line-line1 focus:border-orange-9 max-shell:min-h-touch-min [field-sizing:content] max-w-full min-w-0 rounded-md border border-transparent bg-transparent px-1 font-[inherit] leading-[inherit] font-black tracking-[inherit] text-inherit focus:bg-white focus:outline-none"
      />
      {dirty && (
        <Button
          type="button"
          variant="ghost"
          size="compact"
          data-testid="note-title-undo"
          onClick={undo}
        >
          되돌리기
        </Button>
      )}
      {failed && (
        <small
          role="alert"
          className="font-caption-normal text-system-warning"
        >
          제목을 저장하지 못했어요
        </small>
      )}
    </h1>
  );
};
