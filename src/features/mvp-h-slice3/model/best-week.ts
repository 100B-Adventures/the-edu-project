import type { FeedItem } from './types';

const MAX_BEST = 3;

/** 우수 띠에 올릴 노트: bestWeekOf 가 가장 최근인 주의 항목 최대 3장. 하나도 없으면 null(띠를 그리지 않는다). */
export const pickBestWeek = (items: FeedItem[]) => {
  const picked = items.filter(
    (item) => item.kind === 'NOTE' && Boolean(item.bestWeekOf)
  );
  if (!picked.length) return null;
  const weekOf = picked
    .map((item) => item.bestWeekOf as string)
    .reduce((latest, week) => (week > latest ? week : latest));
  return {
    weekOf,
    items: picked
      .filter((item) => item.bestWeekOf === weekOf)
      .slice(0, MAX_BEST),
  };
};

const md = (date: Date) => `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;

/** "2026-11-17" → "11/17 ~ 11/23" (월요일부터 7일). 형식이 어긋나면 빈 글자. */
export const formatWeekRange = (weekOf: string) => {
  const start = new Date(`${weekOf}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return '';
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  return `${md(start)} ~ ${md(end)}`;
};

/** ISO 시각 → "11/21". 없거나 깨지면 빈 글자. */
export const formatFeedDate = (iso: string | null | undefined) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return md(new Date(date.getTime() + 9 * 60 * 60 * 1000));
};

/**
 * 이번 주 월요일(기기 달력 기준) "YYYY-MM-DD". toISOString 은 UTC 로 바꿔 한국 시간 오전 9시 전에는 전날(일요일)이 나왔고,
 * 그 주로 베스트를 저장하면 후보 목록의 이번 주와 어긋나 '고른 수'가 안 늘었다(UF-57.4).
 */
export const mondayOf = (now: Date = new Date()) => {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
