/**
 * FDD SV2: 풀이 화면 머리의 출처 칩. 어디서 눌러 왔는지(?from=)를 한 줄로 보인다.
 * program → "58일 N일차"(?day=N), homework → "숙제", unit:<id> → "단원 복습". 그 밖·없음은 칩 없음.
 */
export const solveSourceChip = (search: string): string | null => {
  const params = new URLSearchParams(search);
  const from = params.get('from');
  if (from === 'program') {
    const day = Number(params.get('day'));
    return Number.isInteger(day) && day > 0 ? `58일 ${day}일차` : '58일';
  }
  if (from === 'homework') return '숙제';
  if (from?.startsWith('unit:')) return '단원 복습';
  return null;
};
