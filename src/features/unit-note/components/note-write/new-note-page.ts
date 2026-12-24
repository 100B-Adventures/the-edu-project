import type { UnitNoteDetail, UnitNotePage } from '@/entities/unit-note';

/** 새 노트는 서버 쪽이 없어 첫 저장 전에는 한 쪽(빈 종이)만 표시한다. 쪽 추가(C12)는 저장 조건이 없다: 누르면 그때 노트를 만들고(지금 쓴 것을 1쪽으로 저장) 빈 쪽을 붙여 노트 상세로 보낸다. */
export const NEW_PAGE: UnitNotePage = {
  pageId: -1,
  versionId: null,
  position: 0,
  source: 'PEN',
  fileName: '',
  mimeType: null,
  sizeBytes: null,
  viewUrl: null,
  cover: true,
  hiddenByStudent: false,
  teacherId: null,
  teacherMemo: null,
  createdAt: null,
};

/** 아직 노트가 하나도 없는 단원을 위한 빈 상세(자료 창이 수업 층 0개로 열린다). */
export const EMPTY_DETAIL = (nodeId: number): UnitNoteDetail =>
  ({
    nodeId,
    title: null,
    pages: [],
    teachingLayers: [],
    relatedProblems: [],
  }) as unknown as UnitNoteDetail;
