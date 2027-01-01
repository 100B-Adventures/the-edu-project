/*
 * 첫 유입 태그 보관 (2027-01-02, 태그 규칙 = docs/growth/tag-spec.md 1절).
 * 광고로 처음 들어온 주소의 utm 다섯 칸만 이 기기에 30일 두고 가입·결제 이벤트에 싣는다.
 * 카카오 로그인·결제창을 다녀오면 주소에서 utm 이 사라지기 때문이다.
 * 매개변수 이름은 first_utm_* 이다. GA4 의 예약 접두어(_, firebase_, ga_, google_, gtag.)와
 * 예약 이름에 걸리지 않고, 자동 수집되는 source·medium·campaign 을 덮지 않는다.
 * https://support.google.com/analytics/answer/13316687
 */
export const FIRST_TOUCH_KEY = 'odok.first-touch';
export const FIRST_TOUCH_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

const FIELDS = ['source', 'medium', 'campaign', 'content', 'term'] as const;
/** 태그 규칙 밖의 글(공백·@·한글 등)은 보관하지 않는다. */
const VALUE = /^[A-Za-z0-9._-]{1,60}$/;
/** 숫자와 - 만이고 숫자가 9개 이상이면 전화번호 모양이라 버린다. */
const looksLikePhone = (value: string) =>
  /^[0-9-]+$/.test(value) && value.replace(/-/g, '').length >= 9;

export type FirstTouchParams = Partial<
  Record<`first_utm_${(typeof FIELDS)[number]}`, string>
>;

const pick = (read: (field: (typeof FIELDS)[number]) => unknown) => {
  const params: FirstTouchParams = {};
  FIELDS.forEach((field) => {
    const value = read(field);
    if (
      typeof value === 'string' &&
      VALUE.test(value) &&
      !looksLikePhone(value)
    ) {
      params[`first_utm_${field}`] = value;
    }
  });
  return params;
};

const readStored = (now: number): FirstTouchParams | null => {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(FIRST_TOUCH_KEY) ?? 'null'
    ) as { at?: number; values?: Record<string, unknown> } | null;
    if (!saved?.values || typeof saved.at !== 'number') return null;
    if (now - saved.at >= FIRST_TOUCH_KEEP_MS) {
      window.localStorage.removeItem(FIRST_TOUCH_KEY);
      return null;
    }
    // 저장된 값도 다시 거른다. 기기에서 고친 글이 그대로 나가지 않게 한다.
    return pick((field) => saved.values?.[`first_utm_${field}`]);
  } catch {
    return null;
  }
};

/** 지금 주소에 utm 이 있고 보관 중인 첫 유입이 없으면 적는다. 먼저 적힌 것이 이긴다. */
export const captureFirstTouch = (now: number = Date.now()) => {
  if (typeof window === 'undefined' || readStored(now)) return;
  const query = new URLSearchParams(window.location.search);
  const values = pick((field) => query.get(`utm_${field}`));
  if (Object.keys(values).length === 0) return;
  try {
    window.localStorage.setItem(
      FIRST_TOUCH_KEY,
      JSON.stringify({ at: now, values })
    );
  } catch {}
};

export const firstTouchParams = (
  now: number = Date.now()
): FirstTouchParams => {
  if (typeof window === 'undefined') return {};
  captureFirstTouch(now);
  return readStored(now) ?? {};
};
