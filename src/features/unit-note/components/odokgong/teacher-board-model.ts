/** '11/17 화'. 날짜가 없거나 틀리면 빈 글. */
export const boardDay = (value: string | null | undefined) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}/${date.getDate()} ${'일월화수목금토'[date.getDay()]}`;
};

/** '11/17'. */
export const boardDate = (value: string | null | undefined) =>
  boardDay(value).split(' ')[0] ?? '';
