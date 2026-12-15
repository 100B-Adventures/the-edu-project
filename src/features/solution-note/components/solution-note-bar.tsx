'use client';

import { SolveToolBar } from '@/features/open-challenge/components/solve/solve-tool-bar';
import type { PadControls } from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui';

import { StuckReasonChips } from './stuck-reason-chips';

const ExpTag = ({ exp }: { exp: number | undefined }) =>
  exp ? <span className="font-label-heading">+{exp} EXP</span> : null;

type SolutionNoteBarProps = {
  controls: PadControls;
  reasons: string[];
  reasonsPending: boolean;
  onToggleReason: (code: string) => void;
  fixSaved: boolean;
  saving: boolean;
  conflictRefreshFailed: boolean;
  /** 기존 획을 다 불러왔고 바뀐 것이 있을 때만 저장한다. */
  canSave: boolean;
  fixExp: number | undefined;
  blankExp: number | undefined;
  paperPhoto: File | null;
  onPickPhoto: (file: File) => void;
  onClearPhoto: () => void;
  onSaveFix: () => void;
  onBlank: () => void;
};

/**
 * 풀이노트(제출 뒤) 아래 한 줄 막대(시안 solve.html 제출 뒤 막대):
 * 펜 도구(공용 막대) · 막힌 이유 칩 4 · 고친 풀이 저장 · 백지에 다시 풀기(맞혀도 늘 보임). 풀이 화면과 같은 EditShell 막대 자리에 들어간다.
 */
export const SolutionNoteBar = ({
  controls,
  reasons,
  reasonsPending,
  onToggleReason,
  fixSaved,
  saving,
  conflictRefreshFailed,
  canSave,
  fixExp,
  blankExp,
  paperPhoto,
  onPickPhoto,
  onClearPhoto,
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
    {/* 시안 solve.html:604-605 · 883-884: 고친 풀이 저장(흰 바탕 검정 테두리) + 백지에 다시 풀기(주황). 두 단계 없이 처음부터 저장할 수 있다. */}
    <Button
      variant="outlined"
      disabled={conflictRefreshFailed || fixSaved || !canSave}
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
    <Button
      onClick={onBlank}
      data-testid="note-to-blank"
      className="shrink-0"
    >
      백지에 다시 풀기
      <ExpTag exp={blankExp} />
    </Button>
  </div>
);
