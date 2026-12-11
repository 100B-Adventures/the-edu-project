'use client';

import { useState } from 'react';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import type {
  YearEvent,
  YearEventInput,
} from '@/features/schedule/api/schedule-api';
import {
  useYearEventMutations,
  useYearEventsQuery,
} from '@/features/schedule/hooks/use-schedule';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib';
import { useQuery } from '@tanstack/react-query';

import { programBand } from '../model/program-band';
import { YEAR_EVENT_KINDS, nearestDeadlines } from '../model/year-events';

export const YearSchedule = () => {
  const today = new Date();
  const year = today.getFullYear();
  const todayDate = `${year}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const query = useYearEventsQuery(`${year}-01-01`, `${year}-12-31`);
  const mutations = useYearEventMutations();
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<YearEventInput | null>(null);
  const [draft, setDraft] = useState<YearEventInput>({
    kind: 'EXAM',
    title: '',
    startsOn: todayDate,
    endsOn: null,
    targetGrade: null,
  });
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  const allEvents = query.data ?? [];
  const program = useQuery({
    queryKey: ['year-program-band'],
    queryFn: slice3Repository.programOrNull,
    retry: false,
  });
  const band = programBand(program.data ?? null, todayDate);
  const deadlines = nearestDeadlines(allEvents, todayDate);
  const selected = allEvents.find((event) => event.id === selectedId) ?? null;

  const startEditing = (event: YearEvent) => {
    setSelectedId(event.id);
    setEditingId(event.id);
    setEditDraft({
      kind: event.kind,
      title: event.title,
      startsOn: event.startsOn,
      endsOn: event.endsOn,
      targetGrade: event.targetGrade,
    });
  };

  const saveEdit = () => {
    if (editingId === null || !editDraft?.title.trim()) return;
    mutations.update.mutate(
      {
        id: editingId,
        input: { ...editDraft, title: editDraft.title.trim() },
      },
      {
        onSuccess: () => {
          setEditingId(null);
          setEditDraft(null);
        },
      }
    );
  };

  return (
    <section
      className="gap-block-gap flex flex-col"
      aria-label="연간 일정"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-headline2-heading text-gray-12">
          {year}년 학습 지도
        </h2>
        <Button onClick={() => setAdding((value) => !value)}>
          + 시험·모의고사 추가
        </Button>
      </div>
      {adding && (
        <div className="border-line-line1 rounded-card p-card-pad gap-content-gap shell:grid-cols-3 grid border bg-white">
          <Input
            value={draft.title}
            onChange={(event) =>
              setDraft({ ...draft, title: event.target.value })
            }
            placeholder="예: 2학기 기말고사"
            aria-label="일정 제목"
          />
          <select
            aria-label="일정 종류"
            data-testid="year-event-kind"
            value={draft.kind}
            onChange={(event) =>
              setDraft({
                ...draft,
                kind: event.target.value as YearEventInput['kind'],
              })
            }
            className="border-line-line1 rounded-card min-h-touch-min border bg-white px-3"
          >
            {YEAR_EVENT_KINDS.map((kind) => (
              <option
                key={kind.value}
                value={kind.value}
              >
                {kind.label}
              </option>
            ))}
          </select>
          <Input
            type="date"
            value={draft.startsOn}
            onChange={(event) =>
              setDraft({ ...draft, startsOn: event.target.value })
            }
            aria-label="시작일"
          />
          <Button
            disabled={!draft.title.trim() || mutations.create.isPending}
            onClick={() =>
              mutations.create.mutate(
                { ...draft, title: draft.title.trim() },
                { onSuccess: () => setAdding(false) }
              )
            }
          >
            저장
          </Button>
        </div>
      )}
      <ScreenState
        status={query.isPending ? 'loading' : query.isError ? 'error' : 'ready'}
        error={{ onRetry: () => query.refetch() }}
      >
        {/* 시안 plan.html .yr: 1월~12월을 가로 한 줄로 늘어놓고 달 아래에 일정 칩을 둔다. 1023px 이하 좁은 화면만 가로로 밀고, 1024 이상은 12칸을 1fr 로 한 줄에 다 보인다. */}
        <div
          className="border-line-line1 rounded-card p-card-pad overflow-x-auto border bg-white"
          data-testid="year-strip"
        >
          <ol className="gap-inline-gap max-shell:min-w-210 shell:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] grid grid-cols-12">
            {months.map((month) => {
              const events = allEvents.filter(
                (event) => Number(event.startsOn.slice(5, 7)) === month
              );
              const current =
                today.getFullYear() === year && today.getMonth() + 1 === month;
              return (
                <li
                  key={month}
                  data-testid="year-month-row"
                  data-current-month={current ? 'true' : 'false'}
                  className="gap-inline-gap flex min-w-0 flex-col"
                >
                  <b
                    className={cn(
                      'font-body2-heading rounded-card py-1.5 text-center',
                      current ? 'bg-orange-1 text-orange-10' : 'text-gray-9'
                    )}
                  >
                    {month}월
                  </b>
                  {current && (
                    <span className="font-caption-normal text-orange-10 text-center">
                      오늘
                    </span>
                  )}
                  <ul className="border-line-line1 gap-inline-gap flex min-h-30 flex-col border-l border-dashed px-1">
                    {events.map((event) => (
                      <li key={event.id}>
                        <button
                          type="button"
                          aria-pressed={selectedId === event.id}
                          onClick={() => {
                            setSelectedId(
                              selectedId === event.id ? null : event.id
                            );
                            setEditingId(null);
                            setEditDraft(null);
                          }}
                          className={cn(
                            'font-caption-heading rounded-card w-full px-1.5 py-1 text-left break-words',
                            event.kind === 'EXAM'
                              ? 'border-gray-12 text-gray-12 border-2 bg-white'
                              : 'bg-gray-12 text-white',
                            selectedId === event.id &&
                              'outline-orange-9 outline-2'
                          )}
                        >
                          <span className="block">{event.title}</span>
                          <small className="block font-normal opacity-80">
                            {event.startsOn.slice(5).replace('-', '/')}
                          </small>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </div>
        {band && (
          <p
            data-testid="year-program-band"
            className="bg-orange-1 text-orange-11 rounded-card font-body2-heading px-4 py-2"
          >
            {band.label} · {band.startsOn.slice(5).replace('-', '/')} ~{' '}
            {band.endsOn.slice(5).replace('-', '/')}
          </p>
        )}
        {deadlines.length > 0 && (
          <ol
            aria-label="가까운 마감"
            data-testid="year-deadlines"
            className="border-line-line1 rounded-card p-card-pad gap-inline-gap flex flex-col border bg-white"
          >
            {deadlines.map((item) => (
              <li
                key={item.id}
                className="font-body2-heading flex items-center justify-between"
              >
                <span className="text-gray-12">{item.title}</span>
                <span className="text-orange-10">{item.dday}</span>
              </li>
            ))}
          </ol>
        )}
        {allEvents.length === 0 && (
          <p className="font-body2-normal text-gray-8">
            등록한 일정이 없어요. 위 버튼으로 시험·모의고사를 넣어 보세요.
          </p>
        )}
        {selected && (
          <div
            className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
            data-testid="year-event-detail"
          >
            {editingId === selected.id && editDraft ? (
              <div className="gap-inline-gap shell:flex-row flex w-full flex-col">
                <Input
                  value={editDraft.title}
                  onChange={(changeEvent) =>
                    setEditDraft({
                      ...editDraft,
                      title: changeEvent.target.value,
                    })
                  }
                  aria-label="일정 제목 수정"
                />
                <Input
                  type="date"
                  value={editDraft.startsOn}
                  onChange={(changeEvent) =>
                    setEditDraft({
                      ...editDraft,
                      startsOn: changeEvent.target.value,
                    })
                  }
                  aria-label="시작일 수정"
                />
                <Button
                  onClick={saveEdit}
                  disabled={mutations.update.isPending}
                >
                  수정 저장
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditingId(null);
                    setEditDraft(null);
                  }}
                >
                  취소
                </Button>
              </div>
            ) : (
              <div className="gap-content-gap flex items-center justify-between">
                <div>
                  <b className="font-body1-heading text-gray-12">
                    {selected.title}
                  </b>
                  <p className="font-body2-normal text-gray-9">
                    {selected.startsOn}
                    {selected.endsOn ? ` ~ ${selected.endsOn}` : ''}
                  </p>
                </div>
                <div className="gap-inline-gap flex">
                  <Button
                    variant="ghost"
                    onClick={() => startEditing(selected)}
                  >
                    수정
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      mutations.remove.mutate(selected.id);
                      setSelectedId(null);
                    }}
                  >
                    삭제
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </ScreenState>
    </section>
  );
};
