/** "오늘 17:10", 다른 날은 "12월 30일 17:10". */
export const submittedLabel = (at: string, now: Date = new Date()) => {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? `오늘 ${time}`
    : `${date.getMonth() + 1}월 ${date.getDate()}일 ${time}`;
};

const CIRCLED = ['①', '②', '③', '④', '⑤'];

export const answerLabel = (answer: string) =>
  CIRCLED[Number(answer) - 1] ?? answer;

/** 보기가 번호뿐이면(그림 문제) 줄을 두지 않는다. */
export const choiceLine = (choices: string[] | null) =>
  !choices || choices.every((choice, i) => choice.trim() === String(i + 1))
    ? ''
    : choices.map((choice, i) => `${CIRCLED[i] ?? i + 1} ${choice}`).join('  ');

export const studentShortName = (name: string) => name || '학생';
