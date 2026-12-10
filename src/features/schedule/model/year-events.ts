/** FDD TD10·TD11·PL1: 연간 일정의 종류 선택과 가까운 마감 3줄(D-day). */
export const YEAR_EVENT_KINDS = [
  { value: 'EXAM', label: '시험' },
  { value: 'MOCK', label: '모의고사' },
  { value: 'CSAT', label: '수능' },
  { value: 'GOAL', label: '목표' },
  { value: 'ETC', label: '기타' },
] as const;

type DatedEvent = { id: number; title: string; startsOn: string; kind: string };

const dayMs = 24 * 60 * 60 * 1000;

/** 오늘 0시 기준 남은 날. 오늘이면 0, 지났으면 음수. */
export const daysUntil = (startsOn: string, today: string): number =>
  Math.round(
    (Date.parse(`${startsOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      dayMs
  );

export const ddayLabel = (days: number): string =>
  days === 0 ? 'D-day' : days > 0 ? `D-${days}` : `D+${-days}`;

/** 오늘 이후 가까운 순 n 개(기본 3). 목표(GOAL)는 마감이 아니라 뺀다. */
export const nearestDeadlines = <T extends DatedEvent>(
  events: readonly T[],
  today: string,
  limit = 3
): Array<T & { dday: string }> =>
  events
    .filter((event) => event.kind !== 'GOAL' && event.startsOn >= today)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn))
    .slice(0, limit)
    .map((event) => ({
      ...event,
      dday: ddayLabel(daysUntil(event.startsOn, today)),
    }));
