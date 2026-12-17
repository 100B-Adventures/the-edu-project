'use client';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { useNoteReferences } from '@/features/unit-note/hooks/use-note-collaboration';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib/utils';
import { BookOpen, Presentation, type LucideIcon } from 'lucide-react';

/**
 * 시안 note-view '자료' 창. 이번 판은 수업 층(수업노트)과 전자책 쪽수만 싣는다.
 * 강의 구간은 lesson_segment 가 아직 없는 테이블이라(FDD v3.0.9 NB-03, V110 신규) 다음 조각.
 */
type Textbook = { id: number; title: string; anchor: string | null };

type Pick = {
  selectedId?: number | null;
  /** 있으면 수업 자료 줄이 눌러 펼치는 버튼이 된다(시안 note-view .sx: 누르면 크게 펼침). */
  onSelect?: (teachingNoteId: number | null) => void;
};

/**
 * 시안 note-view .sx: 왼쪽 썸네일 칸(길이·쪽수 배지) + 오른쪽 2줄 제목과 부제.
 * 자료 응답에 썸네일 그림이 없어(강의 구간·표지는 다음 조각) 검은 칸 대신 노트 바탕에 종류 아이콘을 둔다.
 */
const MaterialThumb = ({
  badge,
  icon: Icon,
}: {
  badge?: string | null;
  icon: LucideIcon;
}) => (
  <span
    data-testid="note-material-thumb"
    className="border-gray-2 bg-gray-1 text-gray-6 rounded-button relative flex h-15 w-24 shrink-0 items-center justify-center overflow-hidden border"
  >
    <Icon
      aria-hidden
      className="size-6"
    />
    {badge && (
      <em className="font-caption-heading absolute right-1 bottom-1 rounded bg-black/70 px-1 text-white not-italic">
        {badge}
      </em>
    )}
  </span>
);

const MaterialText = ({
  title,
  sub,
}: {
  title: string;
  sub?: string | null;
}) => (
  <span className="min-w-0">
    <b className="font-body2-heading text-text-main text-two-lines block leading-snug">
      {title}
    </b>
    {sub && (
      <small className="font-caption-heading text-gray-9 text-two-lines block">
        {sub}
      </small>
    )}
  </span>
);

const StudentMaterials = ({
  detail,
  pageId,
  selectedId,
  onSelect,
}: {
  detail: UnitNoteDetail;
  pageId: number;
} & Pick) => {
  const references = useNoteReferences(pageId);
  const textbooks = (references.query.data ?? []).filter(
    (reference) => reference.kind === 'TEXTBOOK' || reference.kind === 'PRINT'
  );
  return (
    <MaterialBody
      detail={detail}
      textbooks={textbooks}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  );
};

/** pageId 가 없으면(선생님이 학생 노트를 보는 읽기 전용) 수업 층만 싣는다. */
export const MaterialPanel = ({
  detail,
  pageId,
  selectedId,
  onSelect,
}: {
  detail: UnitNoteDetail;
  pageId?: number;
} & Pick) =>
  pageId ? (
    <StudentMaterials
      detail={detail}
      pageId={pageId}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  ) : (
    <MaterialBody
      detail={detail}
      textbooks={[]}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  );

const MaterialBody = ({
  detail,
  textbooks,
  selectedId,
  onSelect,
}: {
  detail: UnitNoteDetail;
  textbooks: Textbook[];
} & Pick) => {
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
            <span className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2.5 p-1.5">
              <MaterialThumb
                badge={reference.anchor}
                icon={BookOpen}
              />
              <MaterialText
                title={`${reference.title} · ${reference.anchor}`}
              />
            </span>
          </li>
        ))}
        {detail.teachingLayers.map((layer) => {
          const picked = onSelect && selectedId === layer.teachingNoteId;
          const body = (
            <span className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2.5">
              <MaterialThumb
                badge={layer.taughtAt ? monthDayLabel(layer.taughtAt) : null}
                icon={Presentation}
              />
              <MaterialText
                title={layer.title}
                sub={layer.summary}
              />
            </span>
          );
          return (
            <li
              key={layer.teachingNoteId}
              className="font-body2-normal text-gray-10"
            >
              {onSelect ? (
                <Button
                  type="button"
                  variant="unstyled"
                  data-testid="note-material-pick"
                  aria-pressed={!!picked}
                  onClick={() => onSelect(picked ? null : layer.teachingNoteId)}
                  className={cn(
                    // 시안 .sx:hover: 마우스를 올리면 줄 바탕이 옅은 회색이 된다.
                    'min-h-touch-min rounded-button hover:bg-gray-1 block h-auto w-full p-1.5 text-left whitespace-normal',
                    picked && 'bg-orange-1 hover:bg-orange-1'
                  )}
                >
                  {body}
                </Button>
              ) : (
                <>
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
                    <span className="text-text-main font-bold">
                      {layer.title}
                    </span>
                  )}
                  {layer.taughtAt && (
                    <span className="text-gray-8 ml-1">
                      {monthDayLabel(layer.taughtAt)}
                    </span>
                  )}
                  <p className="text-two-lines text-gray-9">{layer.summary}</p>
                </>
              )}
              {picked && (
                <div
                  data-testid="note-material-preview"
                  className="bg-gray-1 rounded-button p-card-pad gap-inline-gap mt-1.5 flex flex-col"
                >
                  <p className="font-body2-heading text-text-main">
                    노트를 크게 펼쳤어요. 자료 창은 옮기거나 접을 수 있어요.
                  </p>
                  {/* A126 시안 note-view .wt: 자료 줄을 누르면 그 자리에서 수업 내용이 펼쳐져 읽힌다(수업 판서는 영상이 아니라 글이라 본문을 그대로 보인다). */}
                  <article
                    data-testid="note-material-inplace"
                    className="flex flex-col gap-1"
                  >
                    <b className="font-body2-heading text-text-main">
                      {layer.title}
                    </b>
                    <p className="font-body2-normal text-gray-10 whitespace-pre-line">
                      {layer.summary}
                    </p>
                  </article>
                  {layer.studyRoomId && (
                    <Link
                      href={PRIVATE.NOTE.DETAIL(
                        layer.studyRoomId,
                        layer.teachingNoteId
                      )}
                      data-testid="note-material-link"
                      className="min-h-touch-min text-text-main inline-flex items-center font-bold underline"
                    >
                      수업노트 열기
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
