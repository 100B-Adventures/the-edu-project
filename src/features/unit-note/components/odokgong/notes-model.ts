import type { UnitNoteNode } from '@/entities/unit-note';

export type NoteSort = 'recent' | 'order' | 'pages';

/** 소단원(리프): 다른 노드의 부모가 아닌 노드. */
export const leafNodes = (nodes: UnitNoteNode[]): UnitNoteNode[] => {
  const parents = new Set(nodes.map((node) => node.parentId));
  return nodes.filter((node) => !parents.has(node.nodeId));
};

export type SubjectSummary = {
  subject: string;
  /** 쓴 단원 수 */
  written: number;
  /** 전체 소단원 수 */
  total: number;
};

/** 시안 notes.html CUR: 공통수학1 부터 확률과 통계까지, 중학수학이 맨 뒤. 목록에 없는 과목은 응답 순서대로 중학수학 앞에 둔다. */
const SUBJECT_ORDER = [
  '공통수학1',
  '공통수학2',
  '대수',
  '미적분Ⅰ',
  '미적분Ⅱ',
  '확률과 통계',
];
const subjectRank = (subject: string) => {
  const index = SUBJECT_ORDER.indexOf(subject);
  if (index >= 0) return index;
  return subject === '중학수학'
    ? SUBJECT_ORDER.length + 1
    : SUBJECT_ORDER.length;
};

/** 과목별 "쓴 단원/전체 단원". 과목 순서는 시안 순서(중학수학 맨 뒤), 나머지는 응답 순서다. */
export const summarizeSubjects = (nodes: UnitNoteNode[]): SubjectSummary[] => {
  const map = new Map<string, SubjectSummary>();
  for (const leaf of leafNodes(nodes)) {
    const entry = map.get(leaf.subject) ?? {
      subject: leaf.subject,
      written: 0,
      total: 0,
    };
    entry.total += 1;
    if (leaf.pageCount > 0) entry.written += 1;
    map.set(leaf.subject, entry);
  }
  return [...map.values()].sort(
    (a, b) => subjectRank(a.subject) - subjectRank(b.subject)
  );
};

/** 정렬. order 는 서버가 준 단원 순서 그대로, 안 쓴 칸은 항상 뒤. */
export const sortLeaves = (
  leaves: UnitNoteNode[],
  sort: NoteSort
): UnitNoteNode[] => {
  if (sort === 'order') return leaves;
  const copy = [...leaves];
  if (sort === 'pages') {
    return copy.sort((a, b) => b.pageCount - a.pageCount);
  }
  return copy.sort((a, b) => {
    if (!a.lastPageAt && !b.lastPageAt) return 0;
    if (!a.lastPageAt) return 1;
    if (!b.lastPageAt) return -1;
    return b.lastPageAt.localeCompare(a.lastPageAt);
  });
};

/** 시안 notes.html:166 '과목 대단원'. 대단원 이름이 이미 과목 이름이면 과목을 한 번만 쓴다(QA N-5 '공통수학1 공통수학1'). */
export const unitHeading = (
  subject: string | null | undefined,
  unit: string | null | undefined
) => {
  const s = subject?.trim() ?? '';
  const u = unit?.trim() ?? '';
  if (!s || u.startsWith(s)) return u || s;
  return [s, u].filter(Boolean).join(' ');
};
