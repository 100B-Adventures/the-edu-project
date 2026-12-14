'use client';

import { SolveToolBar } from '@/features/open-challenge/components/solve/solve-tool-bar';
import type { PadControls } from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui';
import { Pencil } from 'lucide-react';

import { StuckReasonChips } from './stuck-reason-chips';

const ExpTag = ({ exp }: { exp: number | undefined }) =>
  exp ? <span className="font-label-heading">+{exp} EXP</span> : null;

type SolutionNoteBarProps = {
  controls: PadControls;
  reasons: string[];
  reasonsPending: boolean;
  onToggleReason: (code: string) => void;
  fixing: boolean;
  fixSaved: boolean;
  saving: boolean;
  conflictRefreshFailed: boolean;
  fixExp: number | undefined;
  blankExp: number | undefined;
  /** 틀린 풀이만 백지로 갈 수 있다 */
  canBlank: boolean;
  paperPhoto: File | null;
  onPickPhoto: (file: File) => void;
  onClearPhoto: () => void;
  onStartFix: () => void;
  onSaveFix: () => void;
  onBlank: () => void;
};

/**
 * 풀이노트(제출 뒤) 아래 한 줄 막대(시안 solve.html 제출 뒤 막대):
 * 펜 도구 · 막힌 이유 칩 · 고친 풀이 저장 · 백지에 다시 풀기. 풀이 화면과 같은 EditShell 막대 자리에 들어간다.
 */
export const SolutionNoteBar = ({
  controls,
  reasons,
  reasonsPending,
  onToggleReason,
  fixing,
  fixSaved,
  saving,
  conflictRefreshFailed,
  fixExp,
  blankExp,
  canBlank,
  paperPhoto,
  onPickPhoto,
  onClearPhoto,
  onStartFix,
  onSaveFix,
  onBlank,
}: SolutionNoteBarProps) => (
  <div
    role="toolbar"
    aria-label="쓰기 도구와 참고"
    className="gap-inline-gap flex min-w-0 flex-1 flex-wrap items-center"
  >
    <SolveToolBar
      controls={controls}
      onPickPhoto={onPickPhoto}
      photoFull={false}
      photoLabel={false}
    />
    {paperPhoto && (
      <span
        className="font-body2-normal text-gray-10 gap-inline-gap flex items-center"
        data-testid="note-paper-chip"
      >
        {paperPhoto.name}
        <Button
          size="small"
          variant="ghost"
          onClick={onClearPhoto}
        >
          빼기
        </Button>
      </span>
    )}
    {/* 1280 미만은 본문 칸이 좁아 막힌 이유 칩이 한 줄씩 쌓이므로, 칩 줄을 통째로 아래 줄에 둔다 */}
    <div className="max-odok-wide:basis-full max-odok-wide:order-last min-w-0 flex-1">
      <StuckReasonChips
        selected={reasons}
        disabled={reasonsPending}
        onToggle={onToggleReason}
      />
    </div>
    {fixing || fixSaved ? (
      <Button
        variant="outlined"
        disabled={conflictRefreshFailed || fixSaved}
        isLoading={saving}
        onClick={onSaveFix}
        data-testid="note-save-fix"
        className="shrink-0"
      >
        {fixSaved ? (
          '고친 풀이 저장함'
        ) : (
          <>
            고친 풀이 저장
            <ExpTag exp={fixExp} />
          </>
        )}
      </Button>
    ) : (
      <Button
        variant="outlined"
        onClick={onStartFix}
        data-testid="note-start-fix"
        className="shrink-0"
      >
        <Pencil
          size={18}
          aria-hidden="true"
        />
        고치기
      </Button>
    )}
    {canBlank && (
      <Button
        onClick={onBlank}
        data-testid="note-to-blank"
        className="shrink-0"
      >
        백지에 다시 풀기
        <ExpTag exp={blankExp} />
      </Button>
    )}
  </div>
);
