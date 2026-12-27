/** 이름 뒤에 '선생님'을 붙인다. 이름이 이미 '선생님'으로 끝나면 덧붙이지 않고, 이름이 없으면 '선생님'만 쓴다. */
export const withTeacherTitle = (name?: string | null): string => {
  const trimmed = name?.trim() ?? '';
  if (!trimmed) return '선생님';
  return trimmed.endsWith('선생님') ? trimmed : `${trimmed} 선생님`;
};
