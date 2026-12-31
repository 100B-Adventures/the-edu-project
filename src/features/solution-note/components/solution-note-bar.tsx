'use client';

import { SolveToolBar } from '@/features/open-challenge/components/solve/solve-tool-bar';
import type { PadControls } from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui';

import { StuckReasonChips } from './stuck-reason-chips';

const ExpTag = ({ exp }: { exp: number | undefined }) =>
  exp ? <span className="font-label-heading">+{exp} EXP</span> : null;

/**
 * 390: 두 단추가 반씩 나눠 쓰면 '… +10 EXP' 가 단추 끝에 붙어 잘려 보인다. 글자는 끊지 않고,
 * 한 줄에 안 들어가면 EXP 표식이 다음 줄로 내려간다.
 */
const NARROW_ACTION_CLASS =
  'max-shell:order-2 max-shell:h-auto max-shell:min-h-control-md max-shell:min-w-0 max-shell:flex-1 max-shell:flex-wrap max-shell:content-center max-shell:gap-x-1 max-shell:gap-y-0 max-shell:px-2 max-shell:py-1 shell:shrink-0';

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
  photoFull: boolean;
  onPickPhoto: (file: File) => void;
  /** 사진 단추를 누른 때(파일을 고르기 전) */
  onPhotoPress?: () => void;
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
  photoFull,
  onPickPhoto,
  onPhotoPress,
  onSaveFix,
  onBlank,
}: SolutionNoteBarProps) => (
  <div
    role="toolbar"
    aria-label="쓰기 도구와 참고"
    className="gap-inline-gap flex min-w-0 flex-1 flex-wrap items-center"
  >
    <div
      className="contents"
      onClickCapture={(event) => {
        if (
          (event.target as Element).closest('[data-testid="edit-photo-button"]')
        )
          onPhotoPress?.();
      }}
    >
      <SolveToolBar
        controls={controls}
        onPickPhoto={onPickPhoto}
        photoFull={photoFull}
        photoLabel={false}
      />
    </div>
    {/* 시안 solve.html:628 `.ab` role=group aria-label="제출 뒤 할 일": 막힌 이유 칩과 두 단추를 한 묶음으로 이름 붙인다. 배치에는 영향이 없다(contents). */}
    <div
      role="group"
      aria-label="제출 뒤 할 일"
      className="contents"
    >
      {/* 칩 넷이 다 들어갈 폭이 없으면 칩 줄이 통째로 다음 줄로 간다(1024 이상). 1023 이하는 늘 따로 한 줄이다. */}
      <div className="max-shell:order-1! max-shell:basis-full shell:flex shell:min-w-max shell:justify-end min-w-0 flex-1">
        <StuckReasonChips
          selected={reasons}
          disabled={reasonsPending}
          onToggle={onToggleReason}
        />
      </div>
      {/* 시안 solve.html:604-605 · 883-884: 고친 풀이 저장(흰 바탕 검정 테두리) + 백지에 다시 풀기(주황). 두 단계 없이 처음부터 저장할 수 있다. */}
      {/* 1024 이상에서 막대가 꺾여도 두 단추는 한 줄에 붙어 다닌다. */}
      <div className="shell:gap-inline-gap shell:ml-auto shell:flex shell:shrink-0 contents">
        <Button
          variant="outlined"
          disabled={conflictRefreshFailed || fixSaved || !canSave}
          isLoading={saving}
          onClick={onSaveFix}
          data-testid="note-save-fix"
          className={NARROW_ACTION_CLASS}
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
          className={NARROW_ACTION_CLASS}
        >
          백지에 다시 풀기
          <ExpTag exp={blankExp} />
        </Button>
      </div>
    </div>
  </div>
);
