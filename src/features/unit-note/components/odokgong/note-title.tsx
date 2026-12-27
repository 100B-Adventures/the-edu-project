'use client';

import { useEffect, useRef, useState } from 'react';

import { useRenameUnitNote } from '@/features/unit-note/hooks/use-unit-note-query';
import { Button } from '@/shared/components/ui/button';
import { OWN_NOTICE, rejectionReason } from '@/shared/lib/is-globally-notified';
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
 * 비우면 단원 이름으로 돌아간다. 시안처럼 폭을 넘으면 줄이 접히되 줄바꿈 글자는 담지 않는다.
 */
export const NoteTitle = ({
  nodeId,
  saved,
  fallback,
  className,
}: NoteTitleProps) => {
  // 실패는 제목 옆 한 줄로만 알린다.
  const rename = useRenameUnitNote(nodeId, OWN_NOTICE);
  const current = saved ?? fallback;
  const [draft, setDraft] = useState(current);
  const [failure, setFailure] = useState<string | null>(null);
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
        setFailure(null);
      },
      onError: (error) =>
        setFailure(rejectionReason(error) ?? '제목을 저장하지 못했어요'),
    });
  };
  const change = (input: string) => {
    // 붙여 넣거나 끌어다 놓은 줄바꿈은 공백으로. 제목은 한 줄이고 화면에서만 접힌다.
    const value = input.replace(/[\r\n]+/g, ' ');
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
    setFailure(null);
  };
  const dirty = draft.trim() !== lastSaved.current;

  return (
    <h1
      className={cn('flex min-w-0 flex-wrap items-center gap-x-2', className)}
    >
      {/* textarea 는 내용만큼 스스로 늘지 않는다. 같은 글을 안 보이게 깐 ::before 가 칸의 폭과 높이를 정한다(field-sizing 없는 브라우저도 같다). */}
      <span
        data-value={draft}
        className="before:max-shell:min-h-touch-min max-shell:before:py-[calc((var(--spacing-touch-min)-1.25em-2px)/2)] relative inline-grid max-w-full min-w-0 before:invisible before:col-start-1 before:row-start-1 before:border before:px-1 before:[overflow-wrap:anywhere] before:[word-break:keep-all] before:whitespace-pre-wrap before:content-[attr(data-value)_'\200b']"
      >
        <textarea
          aria-label="노트 제목"
          data-testid="note-title-input"
          rows={1}
          value={draft}
          maxLength={NOTE_TITLE_MAX}
          onChange={(event) => change(event.target.value)}
          onBlur={() => save(draft)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              // 한글 조합을 끝내는 Enter 는 저장도 줄바꿈도 하지 않는다.
              if (!event.nativeEvent.isComposing && event.keyCode !== 229)
                event.currentTarget.blur();
            }
            if (event.key === 'Escape') {
              event.stopPropagation();
              undo();
            }
          }}
          className="hover:border-line-line1 focus:border-orange-9 max-shell:py-[calc((var(--spacing-touch-min)-1.25em-2px)/2)] col-start-1 row-start-1 h-full w-0 min-w-full resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-1 py-0 font-[inherit] leading-[inherit] font-black tracking-[inherit] [overflow-wrap:anywhere] [word-break:keep-all] text-inherit focus:bg-white focus:outline-none"
        />
      </span>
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
      {failure && (
        <small
          role="alert"
          className="font-caption-normal text-system-warning max-w-full min-w-0 [overflow-wrap:anywhere] break-keep"
        >
          {failure}
        </small>
      )}
    </h1>
  );
};
