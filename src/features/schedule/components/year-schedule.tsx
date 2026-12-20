'use client';

import { type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useStudentBasicInfo } from '@/features/mypage/common/hooks/student/use-basic-info';
import type {
  YearEvent,
  YearEventInput,
} from '@/features/schedule/api/schedule-api';
import {
  useYearEventMutations,
  useYearEventsQuery,
} from '@/features/schedule/hooks/use-schedule';
import { DueChip } from '@/features/today/components/due-chip';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { useQuery } from '@tanstack/react-query';

import { programBand } from '../model/program-band';
import { YEAR_EVENT_KINDS, nearestDeadlines } from '../model/year-events';
import {
  academicRange,
  academicYearStart,
  endOfMonthIso,
} from '../model/year-grid';
import { YearHeatGrid } from './year-heat-grid';
import { YearPlanBoard } from './year-plan-board';

/** 연간 탭의 오른쪽 카드를 페이지 오른쪽 칸으로 옮겨 그린다(칸이 없으면 제자리). */
const AsideCards = ({
  slot,
  children,
}: {
  slot?: HTMLElement | null;
  children: ReactNode;
}) =>
  slot ? (
    createPortal(
      <div className="gap-block-gap flex min-w-0 flex-col">{children}</div>,
      slot
    )
  ) : (
    <div className="gap-block-gap flex min-w-0 flex-col">{children}</div>
  );

type YearScheduleProps = {
  /** 페이지 오른쪽 칸 안의 빈 자리. 있으면 '다가오는 시험'·'연간 계획' 카드를 거기에 그린다. */
  asideSlot?: HTMLElement | null;
  /** 오늘 탭과 같은 진행 줄("58일 N일차 · 5개 중 1개 완료"). 없으면 줄을 그리지 않는다. */
  progress?: { dayNo?: number | null; total: number; done: number };
};

export const YearSchedule = ({ progress, asideSlot }: YearScheduleProps) => {
  const today = new Date();
  const year = today.getFullYear();
  const todayDate = `${year}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const start = academicYearStart(todayDate);
  const range = academicRange(start);
  const query = useYearEventsQuery(range.from, range.to);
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
  const allEvents = query.data ?? [];
  const program = useQuery({
    queryKey: ['year-program-band'],
    queryFn: slice3Repository.programOrNull,
    retry: false,
  });
  // 시안 today.html OUT(): 학교 밖 학생은 학교 시험 대신 검정고시. 학교 구분은 가입 때 저장된 학생 기본 정보(schoolLevel)를 쓴다.
  const profile = useStudentBasicInfo();
  // 학교 구분을 아직 못 읽었거나 읽기에 실패하면 재학생으로 단정하지 않는다(범례·시험 종류 미확정).
  const schoolKnown = profile.isSuccess;
  const outOfSchool = schoolKnown && profile.data?.schoolLevel === 'OTHER';
  const examName = !schoolKnown
    ? '시험'
    : outOfSchool
      ? '검정고시'
      : '학교 시험';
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

  const toggleSelect = (id: number) => {
    setSelectedId(selectedId === id ? null : id);
    setEditingId(null);
    setEditDraft(null);
  };

  return (
    <section
      className="gap-block-gap flex flex-col"
      aria-label="연간 일정"
    >
      {/* 시안 today.html: 연간 탭 머리 = "연간 계획" + 58일 일차·완료 수 + 마감 칩(그 달 마지막 날). */}
      <div className="gap-x-content-gap gap-y-inline-gap flex flex-wrap items-center">
        <SectionTitle className="whitespace-nowrap">연간 계획</SectionTitle>
        {progress && progress.total > 0 && (
          <small className="font-label-normal text-gray-9">
            {progress.dayNo ? `58일 ${progress.dayNo}일차 · ` : ''}
            {progress.total}개 중 {progress.done}개 완료
          </small>
        )}
        <DueChip
          dueAt={endOfMonthIso(today)}
          dueKind={null}
        />
      </div>
      <ScreenState
        status={query.isPending ? 'loading' : query.isError ? 'error' : 'ready'}
        error={{ onRetry: () => query.refetch() }}
      >
        {/* '다가오는 시험'·'연간 계획' 카드는 시안 plan.html 처럼 페이지의 오른쪽 칸(asideSlot)에 넣는다. 칸이 없으면 아래에 둔다. */}
        <div className="gap-block-gap flex min-w-0 flex-col">
          <div className="gap-block-gap flex min-w-0 flex-col">
            {/* 시안 plan.html 연간(view=year, 정의서 상태 표): 월 칩 · 막대 줄 · 시험 칩 열. 아래 히트맵은 시안 today.html 연간(A277)이다. */}
            <YearPlanBoard
              start={start}
              today={todayDate}
              band={band}
              events={allEvents}
            />
            <YearHeatGrid
              start={start}
              today={todayDate}
              band={band}
              events={allEvents}
              selectedId={selectedId}
            />
            <ul className="font-label-heading text-gray-10 gap-x-content-gap gap-y-inline-gap flex flex-wrap">
              {band && (
                <li
                  data-testid="year-program-band"
                  className="flex items-center gap-1.5"
                >
                  <i className="bg-orange-3 size-3 rounded-sm" />
                  {program.data?.totalDays ?? 58}일 프로그램{' '}
                  {band.startsOn.slice(5).replace('-', '/')} ~{' '}
                  {band.endsOn.slice(5).replace('-', '/')}
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <i className="bg-ai-mark size-3 rounded-sm" />
                모의고사
              </li>
              <li className="flex items-center gap-1.5">
                <i className="bg-gray-12 size-3 rounded-sm" />
                {outOfSchool ? '검정고시 · 공고되면 표시' : examName}
              </li>
              <li className="flex items-center gap-1.5">
                <i className="bg-odok-acc size-3 rounded-sm" />
                수능
              </li>
            </ul>
            {allEvents.length > 0 && (
              <div className="gap-inline-gap flex flex-col">
                <h3 className="font-headline2-heading text-text-main">
                  내 일정
                </h3>
                <ul
                  aria-label="내 일정"
                  data-testid="year-event-list"
                  className="flex flex-col gap-2"
                >
                  {allEvents.map((item) => (
                    <li key={item.id}>
                      <Button
                        variant="unstyled"
                        size="none"
                        type="button"
                        aria-pressed={selectedId === item.id}
                        onClick={() => toggleSelect(item.id)}
                        className="border-line-line1 rounded-card font-body2-heading min-h-touch-min text-gray-12 aria-pressed:border-odok-acc flex w-full items-center justify-between border bg-white px-3 text-left"
                      >
                        <span>{item.title}</span>
                        <span className="text-gray-9">
                          {item.startsOn.slice(5).replace('-', '/')}
                          {item.endsOn && item.endsOn !== item.startsOn
                            ? ` ~ ${item.endsOn.slice(5).replace('-', '/')}`
                            : ''}
                        </span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <AsideCards slot={asideSlot}>
            <div className="gap-inline-gap flex flex-col">
              {deadlines.length > 0 && (
                <>
                  <h3 className="font-headline2-heading text-text-main gap-inline-gap flex items-baseline">
                    다가오는 시험
                    <small className="font-caption-normal text-gray-8">
                      내가 넣은 일정
                    </small>
                  </h3>
                  <ol
                    aria-label="가까운 마감"
                    data-testid="year-deadlines"
                    className="gap-inline-gap flex flex-col"
                  >
                    {deadlines.map((item) => (
                      <li
                        key={item.id}
                        className="border-line-line1 rounded-card font-body2-heading flex items-center justify-between border bg-white px-3 py-2.5"
                      >
                        <span className="text-gray-12">{item.title}</span>
                        <span className="text-odok-acc">{item.dday}</span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <Button
                variant="unstyled"
                size="none"
                type="button"
                onClick={() => setAdding((value) => !value)}
                className="border-odok-acc text-odok-acc rounded-card font-body1-heading mt-2 h-13 w-full border-2 border-dashed bg-white"
              >
                시험·모의고사 일정 넣기
              </Button>
              {adding && (
                <div className="border-line-line1 rounded-card p-card-pad gap-content-gap shell:grid-cols-3 bg-gray-1 grid border">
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
                        {kind.value === 'EXAM' && schoolKnown
                          ? outOfSchool
                            ? '검정고시'
                            : '학교 시험'
                          : kind.label}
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
              <p className="font-body2-normal text-gray-9">
                {allEvents.length === 0
                  ? '등록한 일정이 없어요. 아래 버튼으로 시험·모의고사를 넣어 보세요. '
                  : ''}
                계획은 이번 주 하나로 잡아요. 긴 일정은 연간 선에서 보고, 이번
                주에 끝낼 것만 여기 둬요.
              </p>
            </div>
            <div className="border-line-line1 rounded-card p-card-pad border bg-white">
              <h3 className="font-headline2-heading text-text-main gap-inline-gap flex items-baseline">
                연간 계획
                <small className="font-caption-normal text-gray-8">
                  한 해 동안 무엇을
                </small>
              </h3>
              <p className="font-caption-normal text-gray-9 mt-2">
                학기마다 개념노트 한 권, 방학마다 N회독 몰아서. 긴 일정은 위
                줄에서 한눈에 봐요.
              </p>
            </div>
          </AsideCards>
        </div>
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
