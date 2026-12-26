import { useEffect, useRef } from 'react';

import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { useUnitNoteDetailQuery } from '@/features/unit-note/hooks/use-unit-note-query';

/** from=lesson 으로 열었을 때: 그 수업에서 배운 것(판서)의 칸과, 쓴 쪽에 참조를 붙이는 일. */
export const useLessonRef = (
  nodeId: number,
  pageId: number | undefined,
  lessonRefId: number | undefined
) => {
  const lessonRefDone = useRef(false);
  // FDD NW1(3.1.9 solve.html:541·685): 같은 쪽·같은 수업노트는 한 번만 붙인다(서버도 멱등). 실패해도 쓰기는 막지 않는다.
  const attachLessonRef = (targetPageId: number) => {
    if (lessonRefId === undefined || lessonRefDone.current) return;
    lessonRefDone.current = true;
    void collaborationApi
      .addReference(targetPageId, {
        kind: 'TEACHING_NOTE',
        title: '수업에서 배운 것',
        teachingNoteId: lessonRefId,
      })
      .catch(() => undefined);
  };
  useEffect(() => {
    if (pageId !== undefined) attachLessonRef(pageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, lessonRefId]);
  // A141 시안 solve.html:587·701: from=lesson 이면 그 수업에서 배운 것(판서)이 노트 위에 노란 점선 칸으로 붙는다.
  const lessonLayer = useUnitNoteDetailQuery(
    lessonRefId === undefined ? 0 : nodeId
  ).data?.detail?.teachingLayers.find(
    (layer) => layer.teachingNoteId === lessonRefId
  );
  const lessonDate = lessonLayer?.taughtAt
    ? `${Number(lessonLayer.taughtAt.slice(5, 7))}/${Number(lessonLayer.taughtAt.slice(8, 10))} `
    : '';
  return { attachLessonRef, lessonLayer, lessonDate };
};
