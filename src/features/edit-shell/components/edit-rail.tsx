'use client';

import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import {
  BookOpen,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  ImageIcon,
  MessageSquareMore,
  SlidersHorizontal,
} from 'lucide-react';

import {
  type RailFold,
  type RailPanel,
  type RailPanelId,
} from '../model/rail-config';

const ICONS: Record<RailPanelId, ReactNode> = {
  condition: <SlidersHorizontal size={22} />,
  'concept-note': <BookOpen size={22} />,
  explanation: <BookOpenCheck size={22} />,
  'ai-ask': <MessageSquareMore size={22} />,
  history: <History size={22} />,
  problem: <FileText size={22} />,
  references: <ImageIcon size={22} />,
};

/**
 * 오른쪽 도구 줄(참고 칸). 시안 solve.html:560-572, FDD §19.10.
 * 폭 84(1024 이상)·64(미만), 접으면 36. 런처는 창이 있는 것만(죽은 버튼 0).
 */
export const EditRail = ({
  launchers,
  isOpen,
  onToggle,
  fold,
  onFoldChange,
  mobileOverlay = false,
  aboveSheet = false,
  edge,
}: {
  launchers: RailPanel[];
  isOpen: (panelId: string) => boolean;
  onToggle: (panelId: string, open: boolean) => void;
  fold: RailFold;
  onFoldChange: (next: RailFold) => void;
  /** 풀이 화면 390처럼 본문 폭을 줄이지 않고 위에 띄운다. */
  mobileOverlay?: boolean;
  /** 1023 이하에서 도구 막대까지 덮는 시트가 떠 있다. */
  aboveSheet?: boolean;
  /** 1024 이상: 화면 오른쪽 끝에서 아래 끝까지 잇는다. head 는 머리 줄 밑줄에 붙고, focus 는 머리 줄이 없다. */
  edge?: 'head' | 'focus';
}) => {
  const folded = fold === 'fold';
  const rail = (
    <aside
      aria-label="참고 칸"
      data-testid="edit-rrail"
      data-fold={fold}
      className={cn(
        'border-line-line1 gap-inline-gap-xs shell:top-18 sticky top-0 flex shrink-0 flex-col self-start border-l bg-white p-1.5',
        mobileOverlay &&
          // 아래 도구 막대 높이(--edit-bar-h)는 화면·단계마다 다르다(제출 뒤는 세 줄). 그 위에 앉아야 막대의 단추를 덮지 않는다.
          // 화면에 고정(fixed)하면 끝까지 내렸을 때 제자리로 올라온 막대를 덮는다. 감싼 칸 안에서 붙으면 칸 끝(막대 위)을 넘지 않는다.
          'max-shell:pointer-events-auto max-shell:sticky max-shell:top-auto max-shell:bottom-[calc(var(--edit-bar-h,7.75rem)+env(safe-area-inset-bottom)+0.5rem)] max-shell:group-data-[full=true]/shell:bottom-[calc(var(--edit-bar-h,7.75rem)+env(safe-area-inset-bottom)+1.5rem)] max-h-[calc(100dvh-var(--edit-bar-h,7.75rem)-2rem)] overflow-y-auto',
        // 390 집중: 세로줄은 위 띠 바로 아래부터(시안 집중 화면)
        mobileOverlay &&
          'max-shell:group-data-[focus=true]/shell:fixed max-shell:group-data-[focus=true]/shell:top-[calc(3.5rem+env(safe-area-inset-top))] max-shell:group-data-[focus=true]/shell:bottom-auto max-shell:group-data-[focus=true]/shell:right-0 max-shell:group-data-[focus=true]/shell:max-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-var(--edit-bar-h,7.75rem)-env(safe-area-inset-bottom))]',
        'rounded-l-card max-shell:shadow-odok-2',
        // 세로줄은 감싼 칸이 긋는다.
        edge && 'shell:rounded-none shell:border-l-0',
        folded ? 'w-9' : 'shell:w-21 w-18'
      )}
    >
      <Button
        variant="unstyled"
        type="button"
        aria-label={folded ? '참고 칸 펴기' : '참고 칸 접기'}
        aria-expanded={!folded}
        data-testid="edit-rail-fold"
        onClick={() => onFoldChange(folded ? 'open' : 'fold')}
        className={cn(
          'border-line-line1 text-gray-8 font-caption-heading hover:bg-gray-1 rounded-control-compact flex items-center justify-center border',
          // 시안 solve.html:411 `.rfold{display:none}`: 좁은 폭에서는 펼친 줄에 접기 버튼이 없다(참고 줄이 문제를 덜 가린다).
          folded
            ? 'min-w-touch-min h-30 [writing-mode:vertical-rl]'
            : 'min-h-touch-min max-shell:hidden'
        )}
      >
        {folded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        {!folded && <span>접기</span>}
      </Button>
      {!folded &&
        launchers.map((panel) => {
          const open = isOpen(panel.id);
          return (
            <Button
              variant="unstyled"
              key={panel.id}
              type="button"
              aria-pressed={open}
              data-testid={`edit-rail-${panel.id}`}
              // 준비 중(조건해석)은 보이되 누를 수 없다(paper-shell 부품 0)
              disabled={panel.id === 'condition'}
              aria-disabled={panel.id === 'condition' || undefined}
              onClick={() => onToggle(panel.id, open)}
              className={cn(
                'disabled:cursor-not-allowed disabled:opacity-60',
                'group/launcher rounded-control-compact font-caption-heading relative flex h-13 w-full shrink-0 flex-col items-center justify-center gap-1 whitespace-nowrap',
                'shell:h-16',
                // 비용·'준비 중' 꼬리표가 있는 칸은 내용만큼 키운다(고정 높이면 위아래가 잘린다)
                panel.cost &&
                  'shell:h-auto shell:min-h-16 h-auto min-h-13 py-0.5',
                open
                  ? 'bg-orange-1 text-orange-11'
                  : 'text-gray-10 hover:bg-gray-1'
              )}
            >
              {/* 시안 .fab button:hover i: 아이콘이 살짝 커진다(.15s) */}
              <span className="text-orange-9 transition-transform duration-150 group-hover/launcher:scale-105">
                {ICONS[panel.id as RailPanelId]}
              </span>
              {panel.label}
              {panel.cost && (
                <small
                  className={cn(
                    'bg-orange-1 text-orange-9 font-caption-heading font-extrabold',
                    // 시안 solve.html:549 `[data-w=cond] .soon{order:-1}`: 조건해석 '준비 중' 은 아이콘 위, 해설 비용(30 EXP)은 이름 아래
                    panel.id === 'condition'
                      ? 'text-orange-11 order-first rounded-md px-1.5'
                      : 'rounded-pill px-1',
                    // 정의서 day.solnote: 제출 뒤 해설의 '무료' 꼬리표는 초록
                    panel.cost === '무료' &&
                      'bg-system-success-alt text-system-success-text'
                  )}
                >
                  {panel.cost}
                </small>
              )}
              {panel.badge !== undefined && (
                <span className="bg-gray-12 font-caption-heading absolute top-0.5 right-0 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-white">
                  {typeof panel.badge === 'number' && panel.badge > 99 ? (
                    // 보이는 글자만 줄인다. 화면 읽기 프로그램에는 실제 수를 남긴다.
                    <>
                      <span aria-hidden="true">99+</span>
                      <span className="sr-only">{panel.badge}</span>
                    </>
                  ) : (
                    panel.badge
                  )}
                </span>
              )}
            </Button>
          );
        })}
    </aside>
  );
  if (!mobileOverlay) return rail;
  // 폰: 본문 폭을 줄이지 않는 겹침 칸(화면 오른쪽 끝). 1024 이상은 감싼 칸이 사라진다.
  // 위로 6rem 여유: 낮은 화면(390×664)에서 본문 줄이 늦게 시작해도 항목이 막대 밑으로 밀리지 않는다.
  return (
    <div
      className={cn(
        'max-shell:pointer-events-none max-shell:absolute max-shell:-top-24 max-shell:bottom-0 max-shell:right-[calc(50%-50vw)] max-shell:flex max-shell:flex-col max-shell:items-end max-shell:justify-end',
        edge
          ? cn(
              'shell:border-line-line1 shell:-mr-4 shell:flex shell:flex-col shell:self-stretch shell:border-l shell:bg-white',
              'shell:-mb-[calc(var(--edit-bar-h,0px)+var(--spacing-content-gap))]',
              edge === 'head' && 'shell:-mt-2'
            )
          : 'shell:contents',
        // 덮는 시트와 같은 층(뒤에 놓여 위에 그려진다). 안 올리면 시트가 떠 있는 동안 'AI 질문' 을 못 누른다.
        aboveSheet ? 'max-shell:z-(--z-layer-sheet)' : 'max-shell:z-[45]'
      )}
    >
      {rail}
    </div>
  );
};
