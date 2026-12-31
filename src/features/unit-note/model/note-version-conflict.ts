import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { dismissBottomToast } from '@/shared/components/ui/bottom-toast';
import { getApiError } from '@/shared/lib';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';

/** 다시 저장하면 다른 창의 필기가 지금 노트에서 빠지므로 그 결과를 알린다(풀이노트 문구와 다르다). */
export const NOTE_CONFLICT_MESSAGE =
  '다른 창에서 먼저 저장했어요. 다시 저장하면 지금 화면의 필기로 바뀌어요.';
/** 노트 쓰기 화면은 글(제목·본문)도 함께 저장한다. */
export const NOTE_WRITE_CONFLICT_MESSAGE =
  '다른 창에서 먼저 저장했어요. 다시 저장하면 지금 화면의 글과 필기로 바뀌어요.';
/** 저장 중에 다른 쪽으로 넘긴 뒤의 충돌: 지금 보는 쪽이 아니라 앞 쪽이 저장되지 않았다. */
export const NOTE_CONFLICT_LEFT_PAGE_MESSAGE =
  '앞에서 보던 쪽은 다른 창에서 먼저 저장해 저장하지 못했어요. 그 쪽에서 다시 저장해 주세요.';
const NOTE_CONFLICT_TOAST = 'note-version-conflict';

export const isNoteVersionConflict = (error: unknown) =>
  getApiError(error)?.code === 'UNIT_NOTE_VERSION_CONFLICT';

/** 지금 서버의 가장 새 판 번호. 못 읽으면 undefined(다시 저장이 또 409 를 받고 다시 읽는다). */
export const latestNoteVersionNo = async (pageId: number) => {
  try {
    const versions = await collaborationApi.versions(pageId, OWN_NOTICE);
    return versions.at(-1)?.versionNo ?? 0;
  } catch {
    return undefined;
  }
};

/** 저장 실패 알림의 옵션. 충돌 안내는 다시 저장할 때까지 남는다(다른 알림이 덮어도 다시 뜬다). */
export const saveNoticeOptions = (error: unknown) => ({
  aboveTools: true,
  ...(isNoteVersionConflict(error)
    ? { persist: true, keep: true, toastId: NOTE_CONFLICT_TOAST }
    : {}),
});

/** 저장에 성공하거나 그 노트를 떠나면 충돌 안내를 거둔다. */
export const dismissNoteConflictNotice = () =>
  dismissBottomToast(NOTE_CONFLICT_TOAST);

/**
 * 409 뒤: 다음 저장에 보낼 번호만 새로 받는다. 화면이 보고 있는 판 번호(초안에 남는 `base`)는
 * 저장이 성공할 때까지 그대로 둔다. 그래야 닫았다 열었을 때 옛 초안인지 묻는다.
 */
const rebase = async (
  error: unknown,
  pageId: number | null,
  draft: { send: { current: number } }
) => {
  if (pageId === null || !isNoteVersionConflict(error)) return;
  const latestNo = await latestNoteVersionNo(pageId);
  if (latestNo !== undefined) draft.send.current = latestNo;
};

export const noteConflict = { rebase, noticeOptions: saveNoticeOptions };
