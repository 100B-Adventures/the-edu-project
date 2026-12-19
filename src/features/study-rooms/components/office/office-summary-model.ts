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

/**
 * 머리 카드 진행률 막대(시안 t-room 의 "3기 평균 진행"). 학생별 진도 평균 값은 서버에 없어,
 * 방 기간(시작~끝) 안에서 오늘이 어디쯤인지만 보여 준다. 기간이 없거나 읽을 수 없으면 막대를 그리지 않는다.
 */
export const roomPeriodProgress = (
  summary: Pick<OfficeSummary, 'periodStart' | 'periodEnd'>,
  now: Date = new Date()
): { label: string; percent: number } | undefined => {
  if (!summary.periodStart || !summary.periodEnd) return undefined;
  const start = Date.parse(summary.periodStart);
  const end = Date.parse(summary.periodEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return undefined;
  const ratio = (now.getTime() - start) / (end - start);
  const percent = Math.round(Math.min(Math.max(ratio, 0), 1) * 100);
  return { label: '기간 진행', percent };
};

/**
 * 58일 프로그램 진행 고리 값(시안 3.1.13 day-room). 칸 수 = 방 기간의 날수, 일차 = 오늘이 그 안의 몇째 날인지.
 * 기간을 읽을 수 없거나 58일 프로그램 방이 아니면 undefined 라 고리를 그리지 않는다(글자와 칠한 비율이 어긋나지 않게 한 값에서 둘 다 만든다).
 */
export const roomProgramRing = (
  summary: Pick<OfficeSummary, 'periodStart' | 'periodEnd' | 'roomKind'>,
  now: Date = new Date()
): { day: number; total: number } | undefined => {
  if (summary.roomKind !== 'PROGRAM_58') return undefined;
  if (!summary.periodStart || !summary.periodEnd) return undefined;
  const start = Date.parse(summary.periodStart);
  const end = Date.parse(summary.periodEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
    return undefined;
  const DAY = 86_400_000;
  const total = Math.round((end - start) / DAY) + 1;
  const day = Math.min(
    Math.max(Math.floor((now.getTime() - start) / DAY) + 1, 1),
    total
  );
  return { day, total };
};
