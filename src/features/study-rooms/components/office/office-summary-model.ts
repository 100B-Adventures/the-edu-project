import type { OfficeSummary } from '@/entities/shell/types';

/** "2026-10-30" → "10/30". 읽을 수 없으면 빈 글자. */
const monthDay = (date?: string | null) => {
  const match = date ? /^\d{4}-(\d{2})-(\d{2})/.exec(date) : null;
  return match ? `${match[1]}/${match[2]}` : '';
};

/**
 * 머리 카드 종류 라벨(시안 t-room.html:107). 백엔드 roomKind(B-2) 로 가르고,
 * 값이 없으면(구 백엔드) 학생 수 1명 이하를 1:1 로 본다.
 */
export const roomKindLabel = (summary: OfficeSummary): string => {
  switch (summary.roomKind) {
    case 'PROGRAM_58':
      return '교무실 · 58일 프로그램';
    case 'ONE_ON_ONE':
      return '스터디룸 · 1:1 수업';
    case 'ONE_TO_MANY':
      return '교무실';
    default:
      return summary.memberCounts.student <= 1
        ? '스터디룸 · 1:1 수업'
        : '교무실';
  }
};

/** 머리 한 줄: "녹화 강의 24 · 10/30 ~ 12/25". 값이 있는 것만 잇는다. */
export const roomMetaLine = (summary: OfficeSummary): string | undefined => {
  const parts: string[] = [];
  if (summary.recordedLectureCount && summary.recordedLectureCount > 0) {
    parts.push(`녹화 강의 ${summary.recordedLectureCount}`);
  }
  const start = monthDay(summary.periodStart);
  const end = monthDay(summary.periodEnd);
  if (start && end) parts.push(`${start} ~ ${end}`);
  return parts.length ? parts.join(' · ') : undefined;
};
