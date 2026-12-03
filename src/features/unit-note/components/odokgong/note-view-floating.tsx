'use client';

import { useState } from 'react';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import {
  useNotePins,
  useNoteReferences,
} from '@/features/unit-note/hooks/use-note-collaboration';
import { useMyTreeQuery } from '@/features/weakness-tree/hooks/use-tree';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib/utils';
import { Maximize2, Minus, Network, PlayCircle, X } from 'lucide-react';

import { LatestVersion } from './latest-version';
import { LinkedConcepts, pickLinkedConcepts } from './linked-concepts';
import { MaterialPanel } from './material-panel';

type WindowKey = 'materials' | 'linked';

/**
 * 시안 note-view 아래 떠 있는 행동 막대(.acts): '이 개념으로 풀기' + '핀 N개 고치기'/'노트 쓰기'.
 * 1024 이상은 노트 영역 아래 가운데에, 미만은 탭 막대 위 왼쪽에 뜬다. 자료 창이 열리면 좁은 폭에서는 숨는다.
 */
export const NoteActionBar = ({
  nodeId,
  detail,
  pageId,
  hidden,
}: {
  nodeId: number;
  detail: UnitNoteDetail;
  pageId: number;
  hidden?: boolean;
}) => {
  const pins = useNotePins(pageId, 'student');
  const openCount = (pins.data ?? []).filter(
    (pin) => pin.status === 'OPEN'
  ).length;
  const problem = detail.relatedProblems[0];
  return (
    <div
      data-testid="note-action-bar"
      className={cn(
        'border-line-line1 rounded-card shadow-popover gap-inline-gap fixed bottom-[calc(var(--spacing-odok-tabbar-height)+0.75rem)] left-3 z-(--z-layer-chrome) flex border bg-white p-1.5',
        'shell:absolute shell:right-auto shell:bottom-[1.125rem] shell:left-1/2 shell:-translate-x-1/2 right-20',
        hidden && 'max-shell:hidden'
      )}
    >
      {problem ? (
        <Button
          asChild
          variant="outlined"
          className="max-shell:flex-1 h-11"
        >
          <Link
            data-testid="note-solve-concept"
            href={PRIVATE.DASHBOARD.WRONG_ANSWER_REVIEW(problem.wrongAnswerId)}
          >
            이 개념으로 풀기
          </Link>
        </Button>
      ) : (
        <Button
          variant="outlined"
          disabled
          title="풀 문제가 아직 없어요"
          data-testid="note-solve-concept"
          className="max-shell:flex-1 h-11"
        >
          이 개념으로 풀기
          <span className="sr-only"> · 풀 문제가 아직 없어요</span>
        </Button>
      )}
      <Button
        asChild
        className="max-shell:flex-1 h-11"
      >
        <Link
          data-testid="note-write-link"
          href={PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, pageId)}
        >
          {openCount > 0 ? `핀 ${openCount}개 고치기` : '노트 쓰기'}
        </Link>
      </Button>
    </div>
  );
};

const FloatButton = ({
  label,
  count,
  on,
  onClick,
  testId,
  children,
}: {
  label: string;
  count: number;
  on: boolean;
  onClick: () => void;
  testId: string;
  children: React.ReactNode;
}) => (
  <Button
    type="button"
    variant="unstyled"
    data-testid={testId}
    aria-label={`${label} ${count}`}
    aria-pressed={on}
    onClick={onClick}
    className="font-caption-heading text-text-sub flex h-auto flex-col items-center gap-1.5"
  >
    <span
      className={cn(
        'shadow-card border-line-line1 shell:size-14 relative flex size-12.5 items-center justify-center rounded-full border',
        on ? 'bg-orange-9 text-gray-white' : 'text-orange-9 bg-white'
      )}
    >
      {children}
      <b className="bg-text-main text-gray-white font-caption-heading rounded-pill absolute -top-1 -right-1 min-w-5 px-1.5 text-center">
        {count}
      </b>
    </span>
    <span className="max-shell:hidden">{label}</span>
  </Button>
);

const FloatWindow = ({
  open,
  title,
  className,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  className: string;
  onClose: () => void;
  children: React.ReactNode;
}) => {
  const [min, setMin] = useState(false);
  const [big, setBig] = useState(false);
  if (!open) return null;
  return (
    <section
      role="dialog"
      aria-label={title}
      data-testid="note-float-window"
      className={cn(
        'border-line-line1 rounded-card shadow-popover flex min-w-70 flex-col overflow-hidden border bg-white',
        'fixed right-2 bottom-18 left-2 z-40 max-h-[62vh]',
        'shell:fixed shell:right-24 shell:left-auto shell:z-20 shell:w-85 shell:max-h-none',
        big && 'shell:h-[min(80vh,760px)] shell:w-[min(760px,70vw)]',
        min ? 'h-auto' : className
      )}
    >
      <div className="border-line-line1 flex h-12 flex-none items-center gap-2 border-b pr-2 pl-3">
        <b className="font-body2-heading flex-1 truncate">{title}</b>
        <Button
          variant="ghost"
          aria-label="접기"
          className="size-9 p-0"
          onClick={() => setMin((value) => !value)}
        >
          <Minus aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          aria-label="크게"
          className="max-shell:hidden size-9 p-0"
          onClick={() => setBig((value) => !value)}
        >
          <Maximize2 aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          aria-label={`${title} 닫기`}
          className="size-9 p-0"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      {!min && (
        <div className="gap-content-gap p-content-gap flex flex-1 flex-col overflow-auto">
          {children}
        </div>
      )}
    </section>
  );
};

/**
 * 시안 note-view 오른쪽 떠 있는 동그라미 둘(자료·이어진 개념)과 누르면 열리는 창.
 * 1024 이상은 오른쪽 세로 가운데에서 두 창이 같이 열릴 수 있고, 미만은 아래 시트 하나만 열린다.
 */
export const NoteFloatingTools = ({
  nodeId,
  detail,
  pageId,
  onWindowOpen,
}: {
  nodeId: number;
  detail: UnitNoteDetail;
  pageId: number;
  onWindowOpen?: (open: boolean) => void;
}) => {
  const [open, setOpen] = useState<WindowKey[]>([]);
  const references = useNoteReferences(pageId);
  const tree = useMyTreeQuery();
  const textbooks = (references.query.data ?? []).filter(
    (reference) => reference.kind === 'TEXTBOOK' || reference.kind === 'PRINT'
  );
  const materialCount = detail.teachingLayers.length + textbooks.length;
  const linkedCount = pickLinkedConcepts(
    (tree.data?.groups ?? []).flatMap((group) => group.nodes),
    nodeId
  ).length;
  const change = (next: WindowKey[]) => {
    setOpen(next);
    onWindowOpen?.(next.length > 0);
  };
  const toggle = (key: WindowKey) => {
    const narrow = window.innerWidth < 1024;
    if (open.includes(key)) return change(open.filter((k) => k !== key));
    change(narrow ? [key] : [...open, key]);
  };
  const close = (key: WindowKey) => change(open.filter((k) => k !== key));
  return (
    <>
      <div
        data-testid="note-float-buttons"
        className="gap-inline-gap shell:absolute shell:top-1/2 shell:right-[1.375rem] shell:bottom-auto shell:-translate-y-1/2 shell:gap-4 fixed right-3 bottom-35 z-(--z-layer-chrome) flex flex-col items-center"
      >
        <FloatButton
          testId="note-open-materials"
          label="자료"
          count={materialCount}
          on={open.includes('materials')}
          onClick={() => toggle('materials')}
        >
          <PlayCircle
            aria-hidden="true"
            className="size-6.5"
          />
        </FloatButton>
        <FloatButton
          testId="note-open-linked"
          label="이어진 개념"
          count={linkedCount}
          on={open.includes('linked')}
          onClick={() => toggle('linked')}
        >
          <Network
            aria-hidden="true"
            className="size-6.5"
          />
        </FloatButton>
      </div>
      <FloatWindow
        open={open.includes('materials')}
        title="자료"
        className="shell:top-[calc(var(--spacing-odok-topbar-height)+1.5rem)] shell:h-95"
        onClose={() => close('materials')}
      >
        <MaterialPanel
          detail={detail}
          pageId={pageId}
        />
        <LatestVersion pageId={pageId} />
      </FloatWindow>
      <FloatWindow
        open={open.includes('linked')}
        title="이어진 개념"
        className="shell:top-[calc(var(--spacing-odok-topbar-height)+26.25rem)] shell:h-75"
        onClose={() => close('linked')}
      >
        <LinkedConcepts nodeId={nodeId} />
        <section
          aria-label="이 개념 쓰는 문제"
          className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
        >
          <h2 className="font-body2-heading text-text-main">
            이 개념 쓰는 문제 {detail.relatedProblems.length}
          </h2>
          <ul className="gap-content-gap flex flex-col">
            {detail.relatedProblems.map((problem) => (
              <li key={problem.wrongAnswerId}>
                <Link
                  href={PRIVATE.DASHBOARD.WRONG_ANSWER_REVIEW(
                    problem.wrongAnswerId
                  )}
                  className="font-body2-normal text-gray-10 text-single-line"
                >
                  {problem.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </FloatWindow>
    </>
  );
};
