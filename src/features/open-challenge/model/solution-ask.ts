/**
 * FDD SV7: 해설 보기 확인창 한 단계, 세 줄 문구(시안 3.1.9 screens/solve.html:681 #exask).
 * 비용은 EXP 가 아니라 포인트다(PRD v3.0.5, D-121·D-125). 첫 1회는 무료.
 */
export type SolutionAskCopy = {
  title: string;
  lines: [string, string, string];
  confirm: string;
};

export const solutionAskCopy = (
  free: boolean,
  cost: number
): SolutionAskCopy => ({
  title: free ? '무료로 해설 볼까요?' : `${cost} 포인트 쓰고 해설 볼까요?`,
  lines: [
    '지금 낸 풀이는 ‘해설 보고 낸 풀이’로 남아요',
    '이 문제는 백지노트에 다시 풀어야 해요',
    free
      ? '이번 해설은 무료예요(포인트 차감 없음)'
      : `백지노트에서 또 보면 ${cost} 포인트를 또 써요`,
  ],
  confirm: free ? '무료로 보기' : `${cost} 포인트 쓰고 보기`,
});

/** 오른쪽 줄 '해설' 아래 값. 서버 비용 조회를 따르고, 값이 없으면 30 이다. 단위 말은 화면이 쓰던 것을 넘긴다. */
export const solutionRailCost = (
  cost?: { free: boolean; cost: number },
  unit = 'EXP'
) => (cost?.free ? '무료' : `${cost?.cost || 30} ${unit}`);
