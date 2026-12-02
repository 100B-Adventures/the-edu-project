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
import { Dialog } from '@/shared/components/ui/dialog';
import { PRIVATE } from '@/shared/constants';

import { LinkedConcepts, pickLinkedConcepts } from './linked-concepts';
import { MaterialPanel } from './material-panel';

/**
 * 시안 note-view 의 아래 고정 행동 막대('이 개념으로 풀기' + '핀 N개 고치기'/'노트 쓰기').
 * 1023 이하에서는 탭 막대 바로 위에 고정되고, 1024 이상에서는 제자리 줄로 돌아온다(같은 DOM 한 벌).
 */
export const NoteActionBar = ({
  nodeId,
  detail,
}: {
  nodeId: number;
  detail: UnitNoteDetail;
}) => {
  const page = detail.pages[0];
  const pins = useNotePins(page?.pageId ?? 0, 'student');
  if (!page) return null;
  const openCount = (pins.data ?? []).filter(
    (pin) => pin.status === 'OPEN'
  ).length;
  const problem = detail.relatedProblems[0];
  return (
    <div
      data-testid="note-action-bar"
      className="border-line-line1 gap-content-gap shell:static shell:justify-end shell:border-0 shell:bg-transparent shell:p-0 fixed right-0 bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom))] left-0 z-(--z-layer-chrome) flex border-t bg-white px-4 py-2.5"
    >
      {problem ? (
        <Button
          asChild
          variant="outlined"
          className="shell:flex-none flex-1"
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
          data-testid="note-solve-concept"
          className="shell:flex-none min-h-touch-min h-auto flex-1 whitespace-normal"
        >
          이 개념으로 풀 문제가 아직 없어요
        </Button>
      )}
      <Button
        asChild
        className="shell:flex-none flex-1"
      >
        <Link
          data-testid="note-write-link"
          href={PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, page.pageId)}
        >
          {openCount > 0 ? `핀 ${openCount}개 고치기` : '노트 쓰기'}
        </Link>
      </Button>
    </div>
  );
};

const Badge = ({ count }: { count: number }) => (
  <b className="bg-orange-9 text-gray-white font-caption-heading rounded-pill min-w-5 px-1.5 text-center">
    {count}
  </b>
);

const FloatButton = ({
  label,
  count,
  onClick,
  testId,
}: {
  label: string;
  count: number;
  onClick: () => void;
  testId: string;
}) => (
  <Button
    type="button"
    variant="unstyled"
    data-testid={testId}
    onClick={onClick}
    className="min-h-touch-min bg-gray-white border-line-line1 rounded-pill shadow-popover font-body2-heading text-text-main gap-inline-gap flex items-center border px-4"
  >
    {label}
    <Badge count={count} />
  </Button>
);

const Drawer = ({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) => (
  <Dialog
    isOpen={open}
    onOpenChange={(next) => !next && onClose()}
  >
    <Dialog.Content
      className="p-card-pad gap-content-gap z-(--z-layer-dialog)"
      aria-describedby={undefined}
    >
      <div className="flex items-center justify-between">
        <Dialog.Title className="font-body1-heading">{title}</Dialog.Title>
        <Dialog.Close asChild>
          <Button
            variant="ghost"
            aria-label={`${title} 닫기`}
          >
            닫기
          </Button>
        </Dialog.Close>
      </div>
      {children}
    </Dialog.Content>
  </Dialog>
);

/** 1023 이하 오른쪽 아래 떠 있는 둥근 버튼 둘: 자료(개수) → 자료 서랍, 이어진 개념(개수) → 서랍. 1024 이상은 옆 카드 패널이 대신한다. */
export const NoteMobileExtras = ({
  nodeId,
  detail,
}: {
  nodeId: number;
  detail: UnitNoteDetail;
}) => {
  const [open, setOpen] = useState<'materials' | 'linked' | null>(null);
  const pageId = detail.pages[0]?.pageId;
  const references = useNoteReferences(pageId ?? 0);
  const tree = useMyTreeQuery();
  const textbooks = (references.query.data ?? []).filter(
    (reference) => reference.kind === 'TEXTBOOK' || reference.kind === 'PRINT'
  );
  const materialCount = detail.teachingLayers.length + textbooks.length;
  const linkedCount = pickLinkedConcepts(
    (tree.data?.groups ?? []).flatMap((group) => group.nodes),
    nodeId
  ).length;
  return (
    <>
      <div
        data-testid="note-float-buttons"
        className="gap-inline-gap shell:hidden fixed right-4 bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+5.5rem)] z-(--z-layer-chrome) flex flex-col items-end"
      >
        <FloatButton
          testId="note-open-materials"
          label="자료"
          count={materialCount}
          onClick={() => setOpen('materials')}
        />
        <FloatButton
          testId="note-open-linked"
          label="이어진 개념"
          count={linkedCount}
          onClick={() => setOpen('linked')}
        />
      </div>
      <Drawer
        open={open === 'materials'}
        onClose={() => setOpen(null)}
        title="자료"
      >
        <MaterialPanel
          detail={detail}
          pageId={pageId}
        />
      </Drawer>
      <Drawer
        open={open === 'linked'}
        onClose={() => setOpen(null)}
        title="이어진 개념"
      >
        <LinkedConcepts nodeId={nodeId} />
      </Drawer>
    </>
  );
};
