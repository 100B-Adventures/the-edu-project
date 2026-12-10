/**
 * FDD TD1: 오늘 화면 머리 칩 문구(시안 today.html #stage). 서버가 주는 값이 먼저고,
 * 없으면 트랙으로 정한다: 혼자 하는 학생 / 1:1 수업. 58일 "N등급 정체 단계"는 레벨 결과가 있어야 해서 서버 값만 쓴다.
 */
export const stageChipLabel = (
  serverLabel: string | null | undefined,
  track: 'FREE' | 'ONE' | 'PAID' | undefined
): string | null => {
  if (serverLabel) return serverLabel;
  if (track === 'FREE') return '혼자 하는 학생';
  if (track === 'ONE') return '1:1 수업';
  return null;
};
