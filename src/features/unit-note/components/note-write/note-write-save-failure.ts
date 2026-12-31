import { toast } from 'react-toastify';

import { notifyDraftSaveFailed } from '@/features/unit-note/lib/ink-draft';
import { saveFailureReason } from '@/features/unit-note/model/note-save-failure';
import {
  NOTE_CONFLICT_LEFT_PAGE_MESSAGE,
  NOTE_WRITE_CONFLICT_MESSAGE,
  isNoteVersionConflict,
  noteConflict,
} from '@/features/unit-note/model/note-version-conflict';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';

import type { useNoteDraft } from './use-note-draft';

/**
 * 노트 쓰기 화면의 저장 실패(AC-85g): 쓴 것은 그대로 두고 저장 단추가 '다시 저장'이 된다.
 * 안내는 하나다: 막힌 이유를 알면 그것을, 모르면 화면 문구를. 그다음 이 기기에 초안을 남긴다.
 */
export const handleNoteWriteFailure = async (
  error: unknown,
  {
    pageId,
    draft,
    buildDraft,
    onDraftKept,
  }: {
    pageId: number | null;
    draft: ReturnType<typeof useNoteDraft>;
    buildDraft: () => Promise<string>;
    onDraftKept: () => void;
  }
) => {
  const conflict = isNoteVersionConflict(error);
  if (conflict && !draft.onScreen.current) {
    // 화면을 떠난 뒤에 온 충돌: 남는 안내는 다른 화면에 계속 뜨므로 한 번만 알린다.
    toast.error(NOTE_CONFLICT_LEFT_PAGE_MESSAGE);
  } else {
    showBottomToast(
      // 이 화면은 다시 저장하면 글도 지금 것으로 바뀐다.
      conflict
        ? NOTE_WRITE_CONFLICT_MESSAGE
        : (saveFailureReason(error) ??
            '저장하지 못했어요. 쓴 것은 그대로 있어요. 다시 저장해 주세요.'),
      noteConflict.noticeOptions(error)
    );
  }
  try {
    await draft.write(buildDraft);
    onDraftKept();
  } catch {
    notifyDraftSaveFailed();
  }
  await noteConflict.rebase(error, pageId, draft);
};
