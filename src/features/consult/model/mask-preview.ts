/**
 * 공개 글로 올리기 전에 이름·학교·학원·연락처를 지운 모습을 미리 보여 준다(시안 pub.worry 의 '이렇게 바꿔서 올려요').
 * 서버 ConsultationMasker 와 같은 규칙이다. 서버가 올릴 때 다시 지우므로 이 미리보기는 안내용이다.
 */
export const MASK = '○○';

const PATTERNS: RegExp[] = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/g,
  /(?:https?:\/\/|www\.)\S+/gi,
  /(?<!\d)0\d{1,2}[ -]?\d{3,4}[ -]?\d{4}(?!\d)/g,
  /[가-힣]{1,8}(?:초등학교|중학교|고등학교|대학교)/g,
  /[가-힣]{2,5}(?:초|중|고)(?=\s*[1-6]\s*학년)/g,
  /[가-힣A-Za-z0-9]{1,10}학원/g,
];

export const maskForPublic = (text: string, name?: string): string => {
  let masked = text;
  const trimmedName = name?.trim();
  if (trimmedName) masked = masked.split(trimmedName).join(MASK);
  for (const pattern of PATTERNS) masked = masked.replace(pattern, MASK);
  return masked.trim();
};

/** 바뀐 곳이 있는지. 미리보기에서 "지울 것이 없었어요" 안내를 가르는 데 쓴다. */
export const hasMaskedParts = (text: string, name?: string): boolean =>
  maskForPublic(text, name) !== text.trim();
