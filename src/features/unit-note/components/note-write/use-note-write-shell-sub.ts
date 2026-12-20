'use client';

import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { subjectDisplayLabel } from '@/shared/constants/subject';

/** 시안 note.write 상단 바: '내 노트' 아래 작은 글씨 '과목 · 단원'(노트 상세 note-viewer 와 같은 방식). 단원을 못 읽었으면 비운다. */
export const useNoteWriteShellSub = (
  node: { subject?: string | null; displayName?: string | null } | undefined
) =>
  useShellSub(
    node
      ? [subjectDisplayLabel(node.subject as never), node.displayName]
          .filter(Boolean)
          .join(' · ')
      : ''
  );
