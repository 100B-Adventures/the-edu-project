'use client';

import Image from 'next/image';

import type { UnitNoteNode } from '@/entities/unit-note';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { FileText, Plus } from 'lucide-react';

type NotesGridProps = {
  leaves: UnitNoteNode[];
  selectedNodeId: number | null;
  onSelect: (nodeId: number) => void;
  /** 시안 notes.html:164 data-act="pick": 끝의 점선 '새 단원' 칸. false 면 칸을 그리지 않는다(과목에 더 만들 단원이 없을 때). */
  showNewUnit?: boolean;
  /** 점선 칸이 가리키는 다음 단원 이름(시안 notes.html:164 aria-label '<단원> 첫 노트 쓰기'). 없으면 일반 이름. */
  nextUnitName?: string;
  onNewUnit: () => void;
  /** 단원별 풀이노트 수. 묶음 한 장 수 = 개념 + 풀이 최대 3(시안 notes.html:164, N5). 모르면 0. */
  solutionCounts?: Record<number, number>;
};

/**
 * 뒤 장 두 겹: 시안 .fsh 는 -4deg·+6px 씩 어긋나고(notes.html:111-116) 묶음 위에 마우스를 올리면(≥1024 마우스)
 * 1.6배(-6.4°·9.6px, -12.8°·19.2px)로 벌어진다. 위 장은 곧게 선다. 동작 줄이기면 transition 없이 바로 바뀐다.
 */
// Tailwind 는 클래스 이름을 글자 그대로 찾으므로 변형을 문자열 보간으로 만들면 CSS 가 생기지 않는다. 통째로 적는다.
const BACK_SHEETS = [
  '-rotate-[4deg] translate-x-1.5 [@media(hover:hover)_and_(min-width:1024px)]:group-hover:-rotate-[6.4deg] [@media(hover:hover)_and_(min-width:1024px)]:group-hover:translate-x-[9.6px]',
  '-rotate-[8deg] translate-x-3 [@media(hover:hover)_and_(min-width:1024px)]:group-hover:-rotate-[12.8deg] [@media(hover:hover)_and_(min-width:1024px)]:group-hover:translate-x-[19.2px]',
] as const;

const SHEET =
  'absolute inset-[8px_18px_0_6px] origin-bottom-left overflow-hidden rounded-odok-paper bg-white shadow-[0_1px_2px_#0002,0_6px_16px_#0000001a] transition-transform duration-200 ease-(--ease-odok) motion-reduce:transition-none';

/** 폴더 한 묶음(겹친 종이 전체)이 눌릴 때 0.98 로 작아진다(시안 .bk:active .stack). 마우스 호버는 위 뒤 장 벌어짐이 맡는다. 동작 줄이기면 멈춘다. */
const STACK =
  'relative block aspect-[4/3] transition-transform duration-(--motion-press) ease-(--ease-odok) group-active:scale-[0.98] motion-reduce:transition-none motion-reduce:group-active:scale-100';

/**
 * 단원 폴더 격자(시안 notes.html:111-125 .fgrid·.fold). 쓴 단원만 겹친 종이 폴더로 보이고,
 * 이름 줄은 '점 + 단원 이름 + 쪽 수'다. 390 은 두 열, 그 위는 190 이상 칸이 자동으로 늘어난다.
 */
export const NotesGrid = ({
  leaves,
  selectedNodeId,
  onSelect,
  showNewUnit = true,
  nextUnitName,
  onNewUnit,
  solutionCounts = {},
}: NotesGridProps) => (
  <ul
    data-testid="notes-folders"
    className="odok-fold:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] odok-fold:gap-x-4 odok-fold:gap-y-5 grid grid-cols-2 gap-x-3 gap-y-4"
  >
    {leaves.map((leaf) => {
      const totalCount = leaf.pageCount + (solutionCounts[leaf.nodeId] ?? 0);
      const filled = totalCount > 0;
      const selected = selectedNodeId === leaf.nodeId;
      const sheets = Math.min(3, Math.max(1, totalCount));
      return (
        <li
          key={leaf.nodeId}
          className="min-w-0"
        >
          <Button
            type="button"
            variant="unstyled"
            size="none"
            onClick={() => onSelect(leaf.nodeId)}
            aria-pressed={selected}
            aria-label={
              filled
                ? `${leaf.displayName} 노트 열기`
                : `${leaf.displayName} 첫 노트 쓰기`
            }
            className="group grid w-full content-start gap-2.5 border-0 text-left whitespace-normal"
          >
            <span className={STACK}>
              {filled
                ? [...BACK_SHEETS.slice(0, sheets - 1)]
                    .reverse()
                    .map((tilt) => (
                      <span
                        key={tilt}
                        aria-hidden
                        className={cn(SHEET, tilt)}
                      />
                    ))
                : null}
              <span
                className={cn(
                  SHEET,
                  !filled &&
                    'border-line-line1 bg-gray-1 text-gray-9 grid place-items-center border-2 border-dashed shadow-none',
                  selected && 'outline-orange-9 outline-3 outline-offset-2'
                )}
              >
                {filled && leaf.coverPage?.viewUrl ? (
                  <Image
                    src={leaf.coverPage.viewUrl}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 190px, 50vw"
                    unoptimized
                    className="object-cover object-top"
                  />
                ) : filled ? (
                  // 사진 없는 노트: 빈 흰 칸 대신 종이 바탕과 아이콘으로 '노트가 있다'를 보인다(디자인 QA note.list).
                  <span
                    data-testid="notes-cover-fallback"
                    className="bg-odok-note-bg text-gray-8 grid size-full place-items-center"
                  >
                    <FileText
                      size={28}
                      aria-hidden="true"
                    />
                  </span>
                ) : null}
                {!filled && (
                  <Plus
                    size={28}
                    aria-hidden="true"
                  />
                )}
              </span>
              {leaf.openPins > 0 && (
                <i
                  role="img"
                  aria-label={`남은 핀 ${leaf.openPins}개`}
                  data-testid="notes-open-pins"
                  className="bg-orange-9 absolute top-0 right-3 z-10 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-extrabold text-white not-italic shadow-[0_2px_6px_#0003]"
                >
                  {leaf.openPins}
                </i>
              )}
            </span>
            <span className="flex min-w-0 items-center gap-2 text-base">
              <i className="bg-orange-9 size-2 shrink-0 rounded-full" />
              <b
                className={cn(
                  'min-w-0 truncate font-extrabold',
                  !filled && 'text-gray-9'
                )}
              >
                {leaf.displayName}
              </b>
              {filled && (
                <span className="bg-gray-1 text-gray-9 shrink-0 rounded-full px-2 py-0.5 text-xs font-extrabold">
                  {totalCount}
                </span>
              )}
            </span>
          </Button>
        </li>
      );
    })}
    {showNewUnit && (
      <li className="min-w-0">
        <Button
          type="button"
          variant="unstyled"
          size="none"
          onClick={onNewUnit}
          aria-label={
            nextUnitName
              ? `새 단원 (${nextUnitName} 첫 노트 쓰기)`
              : '새 단원 (대단원 고르기)'
          }
          data-testid="notes-new-unit"
          className="group grid w-full content-start gap-2.5 border-0 text-left whitespace-normal"
        >
          <span className={STACK}>
            <span
              className={cn(
                SHEET,
                'border-line-line1 bg-gray-1 text-gray-9 grid place-items-center border-2 border-dashed shadow-none'
              )}
            >
              <Plus
                size={28}
                aria-hidden="true"
              />
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-2 text-base">
            <i className="bg-gray-5 size-2 shrink-0 rounded-full" />
            <b className="text-gray-9 min-w-0 truncate font-extrabold">
              새 단원
            </b>
          </span>
        </Button>
      </li>
    )}
  </ul>
);
