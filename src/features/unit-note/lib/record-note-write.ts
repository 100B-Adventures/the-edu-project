import { scheduleApi } from '@/features/schedule/api/schedule-api';

/**
 * 노트 저장을 활동 원장에 남긴다. 원장은 (학생, ref_type, ref_id) 가 유일하고 시간이 겹치면 거절한다(409
 * DUPLICATED/OVERLAP). 쪽(page)을 키로 쓰면 같은 쪽의 두 번째 저장이 늘 409 라서, 저장한 판(version)을
 * 키로 쓰고 다음 저장의 시작을 이번 끝으로 옮겨 구간이 겹치지 않게 한다.
 */
export const recordNoteWrite = (
  versionId: number,
  startedAt: { current: string }
) => {
  const endedAt = new Date().toISOString();
  void scheduleApi
    .createActivitySession({
      kind: 'NOTE_WRITE',
      startedAt: startedAt.current,
      endedAt,
      refType: 'UNIT_NOTE_VERSION',
      refId: versionId,
    })
    .then(() => {
      startedAt.current = endedAt;
    })
    .catch(() => undefined);
};
