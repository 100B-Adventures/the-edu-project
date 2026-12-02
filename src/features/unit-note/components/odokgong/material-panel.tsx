'use client';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { useNoteReferences } from '@/features/unit-note/hooks/use-note-collaboration';
import { PRIVATE } from '@/shared/constants';

/**
 * 시안 note-view '자료' 창. 이번 판은 수업 층(수업노트)과 전자책 쪽수만 싣는다.
 * 강의 구간은 lesson_segment 가 아직 없는 테이블이라(FDD v3.0.9 NB-03, V110 신규) 다음 조각.
 */
type Textbook = { id: number; title: string; anchor: string | null };

const StudentMaterials = ({
  detail,
  pageId,
}: {
  detail: UnitNoteDetail;
  pageId: number;
}) => {
  const references = useNoteReferences(pageId);
  const textbooks = (references.query.data ?? []).filter(
    (reference) => reference.kind === 'TEXTBOOK' || reference.kind === 'PRINT'
  );
  return (
    <MaterialBody
      detail={detail}
      textbooks={textbooks}
    />
  );
};

/** pageId 가 없으면(선생님이 학생 노트를 보는 읽기 전용) 수업 층만 싣는다. */
export const MaterialPanel = ({
  detail,
  pageId,
}: {
  detail: UnitNoteDetail;
  pageId?: number;
}) =>
  pageId ? (
    <StudentMaterials
      detail={detail}
      pageId={pageId}
    />
  ) : (
    <MaterialBody
      detail={detail}
      textbooks={[]}
    />
  );

const MaterialBody = ({
  detail,
  textbooks,
}: {
  detail: UnitNoteDetail;
  textbooks: Textbook[];
}) => {
  const count = detail.teachingLayers.length + textbooks.length;

  return (
    <section
      aria-label="자료"
      data-testid="note-materials"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-body2-heading text-text-main">
        {count > 0 ? `자료 ${count}` : '자료'}
      </h2>
      {count === 0 && (
        <p className="font-body2-normal text-gray-9">
          수업 자료나 전자책 쪽수를 붙이면 여기에 보여요
        </p>
      )}
      <ul className="gap-content-gap flex flex-col">
        {textbooks.map((reference) => (
          <li
            key={`ref-${reference.id}`}
            className="font-body2-normal text-gray-10"
          >
            <span className="text-text-main font-bold">
              {reference.title} · {reference.anchor}
            </span>
          </li>
        ))}
        {detail.teachingLayers.map((layer) => (
          <li
            key={layer.teachingNoteId}
            className="font-body2-normal text-gray-10"
          >
            {layer.studyRoomId ? (
              <Link
                href={PRIVATE.NOTE.DETAIL(
                  layer.studyRoomId,
                  layer.teachingNoteId
                )}
                data-testid="note-material-link"
                className="min-h-touch-min text-text-main inline-flex items-center font-bold underline"
              >
                {layer.title}
              </Link>
            ) : (
              <span className="text-text-main font-bold">{layer.title}</span>
            )}
            {layer.taughtAt && (
              <span className="text-gray-8 ml-1">
                {monthDayLabel(layer.taughtAt)}
              </span>
            )}
            <p className="text-two-lines text-gray-9">{layer.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
};
