'use client';

import { useEffect, useState } from 'react';

import { Textarea } from '@/shared/components/ui';
import { Button } from '@/shared/components/ui/button';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { cn } from '@/shared/lib';

/**
 * 오른쪽 칸 맨 위 "자주 볼 메모 · 명언" 카드(시안 v3.1.9 today.html `.focus-note`).
 * 서버에 메모 저장 API 가 아직 없어(⛔ 계약 없음) 메모·켜기·탭은 이 브라우저에만 저장한다.
 * "선생님 한 줄"은 데이터 원천이 없어 그리지 않는다.
 */
const STORAGE_KEY = 'odok.today.focus-note.v1';

type FocusTab = 'memo' | 'quote';

type Saved = { text: string; on: boolean; tab: FocusTab };

/** 시안 v3.1.9 today.html 의 명언 문구(D-157: 시안끼리 다르면 3.1.9). */
const QUOTES = ['설명할 수 있을 때 비로소 내 것이 된다.'] as const;

const read = (): Saved => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Saved>;
      return {
        text: typeof parsed.text === 'string' ? parsed.text : '',
        on: parsed.on !== false,
        tab: parsed.tab === 'quote' ? 'quote' : 'memo',
      };
    }
  } catch {
    /* 저장소를 못 읽으면 기본값으로 보인다 */
  }
  return { text: '', on: true, tab: 'memo' };
};

const write = (value: Saved) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* 저장 실패는 화면 동작을 막지 않는다 */
  }
};

export const FocusNote = ({ className }: { className?: string }) => {
  const [state, setState] = useState<Saved>({
    text: '',
    on: true,
    tab: 'memo',
  });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setState(read());
    setReady(true);
  }, []);
  const update = (patch: Partial<Saved>) =>
    setState((current) => {
      const next = { ...current, ...patch };
      write(next);
      return next;
    });
  // 서버(UTC)와 브라우저(KST)의 날짜가 달라지는 시간대에 서로 다른 명언이 그려져 하이드레이션 오류(#418)가 났다. 붙은 뒤(ready)에만 날짜로 고른다.
  const quote = QUOTES[(ready ? new Date().getDate() : 0) % QUOTES.length];

  return (
    <section
      aria-label="자주 볼 메모와 명언"
      data-testid="focus-note"
      className={cn(
        'rounded-odok-panel border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white',
        className
      )}
    >
      <div className="gap-inline-gap flex items-center justify-between">
        <SegmentedTabs
          ariaLabel="메모 종류"
          variant="split"
          items={[
            { id: 'memo', label: '자주 볼 메모' },
            { id: 'quote', label: '명언' },
          ]}
          value={state.tab}
          onChange={(id) => update({ tab: id as FocusTab })}
        />
        <Button
          type="button"
          variant="unstyled"
          size="none"
          aria-pressed={state.on}
          data-testid="focus-note-switch"
          onClick={() => update({ on: !state.on })}
          // 시안 .focus-switch: 켜짐은 흰 바탕에 테두리·진한 글자, 꺼짐은 옅은 바탕에 흐린 글자(검정 채움은 탭의 켜짐 모양이라 겹치지 않게 한다).
          className={cn(
            "rounded-row min-w-touch-min font-label-heading border-gray-3 relative h-9.5 border px-3 after:absolute after:inset-x-0 after:-inset-y-0.75 after:content-['']",
            state.on
              ? 'text-text-main hover:bg-gray-1 bg-white'
              : 'text-gray-9 bg-gray-1 hover:bg-gray-2'
          )}
        >
          {state.on ? 'ON' : 'OFF'}
        </Button>
      </div>
      {state.on && ready && state.tab === 'memo' && (
        <Textarea
          aria-label="자주 볼 메모"
          data-testid="focus-note-text"
          rows={3}
          maxLength={120}
          value={state.text}
          onChange={(event) => update({ text: event.target.value })}
          placeholder="자꾸 틀리는 것 한 줄을 적어 두세요"
        />
      )}
      {state.on && state.tab === 'quote' && (
        <p
          data-testid="focus-note-quote"
          className="font-body1-heading text-text-main"
        >
          {quote}
        </p>
      )}
      {!state.on && (
        <p className="font-caption-normal text-gray-9">
          메모를 꺼 두었어요. ON 을 누르면 다시 보여요.
        </p>
      )}
    </section>
  );
};
