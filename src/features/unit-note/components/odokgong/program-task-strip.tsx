'use client';

import Link from 'next/link';

import type { UnitNoteNode } from '@/entities/unit-note';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { PRIVATE } from '@/shared/constants';
import { useQuery } from '@tanstack/react-query';
import { NotebookPen } from 'lucide-react';

/**
 * 58일 프로그램 과제 띠(시안 notes.html:153 .ptask). 58일 학생에게만 오늘 과제의
 * 단원 개념노트 쓰기 링크와, 그 단원에 선생님 핀이 남았으면 노트 보기 링크를 보인다.
 * 58일 학생이 아니면(응답 오류·빈 목록·단원 없음) 띠를 그리지 않는다.
 */
export const ProgramTaskStrip = ({
  nodes,
  today,
}: {
  nodes: UnitNoteNode[];
  /** "YYYY-MM-DD" (시험에서 고정하려고 주입) */
  today: string;
}) => {
  const days = useQuery({
    queryKey: ['unit-note', 'program-days'],
    queryFn: () => slice3Repository.programDays(),
    retry: false,
    staleTime: 60_000,
  });
  const list = days.data ?? [];
  const day =
    list.find((item) => item.date === today && !item.done) ??
    list.find((item) => !item.done && item.conceptNodeId);
  const nodeId = day?.conceptNodeId ?? null;
  if (!day || nodeId === null) return null;
  const node = nodes.find((item) => item.nodeId === nodeId);
  const writeHref = node?.coverPage
    ? PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, node.coverPage.pageId)
    : PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId);
  return (
    <div
      className="rounded-card border-line-line1 gap-inline-gap p-card-pad flex flex-wrap items-center border bg-white"
      data-testid="notes-program-strip"
    >
      <span className="bg-gray-12 font-caption-heading rounded-pill px-3 py-1 text-white">
        58일 프로그램 과제
      </span>
      <Link
        href={writeHref}
        className="rounded-pill border-line-line1 text-text-main bg-gray-1 inline-flex min-h-11 items-center gap-1 border px-3 font-bold"
      >
        <NotebookPen
          size={16}
          aria-hidden="true"
        />
        {day.title} · 개념노트 쓰기
      </Link>
      {node && node.openPins > 0 && (
        <Link
          href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}
          className="rounded-pill border-line-line1 text-orange-8 bg-gray-1 inline-flex min-h-11 items-center border px-3 font-bold"
        >
          냈어요 · 선생님 핀 {node.openPins}
        </Link>
      )}
    </div>
  );
};
