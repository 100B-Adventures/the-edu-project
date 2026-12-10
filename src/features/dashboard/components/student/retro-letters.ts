/** FDD TD16: 회고 저장 뒤 링크의 편지 칩. 편지가 0 이면 숨기고 링크 문구만 남는다(시안 today.html #retroLink). */
export const retroLinkLabel = (letterCount: number): string =>
  letterCount > 0
    ? `지난 회고 몰아 보기 · 선생님 편지 ${letterCount}`
    : '지난 회고 몰아 보기';
