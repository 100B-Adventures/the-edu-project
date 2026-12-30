import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { getApiError } from '@/shared/lib';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';

/** 풀이노트의 같은 상황과 같은 문구. */
export const NOTE_CONFLICT_MESSAGE =
  '다른 곳에서 먼저 저장했어요. 쓴 필기는 남겨둘 테니 다시 저장해 주세요.';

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

/** 409 뒤: 화면의 획은 그대로 두고 판 번호만 새로 딛는다. 초안은 부르기 전에 옛 번호로 남겨 둔다. */
export const rebaseAfterConflict = async (
  error: unknown,
  pageId: number | null,
  draft: { base: { current: number } }
) => {
  if (pageId === null || !isNoteVersionConflict(error)) return;
  const latestNo = await latestNoteVersionNo(pageId);
  if (latestNo !== undefined) draft.base.current = latestNo;
};
