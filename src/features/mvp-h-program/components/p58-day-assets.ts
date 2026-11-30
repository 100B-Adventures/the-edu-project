/**
 * p58.day 자리 이미지. 시안 3.0.3 의 assets/ 와 같은 파일을 가리킨다.
 * 파일은 D-b 브랜치가 mvp-front/public/odok/ 로 옮기는 중이다. 그 PR 이 src/shared/assets/odok-assets.ts
 * 상수를 만들면 아래 세 줄을 그 상수 참조로 바꾼다(값 변경만, 화면 코드 변경 없음).
 */
export const P58_DAY_ASSETS = {
  workbook: '/odok/workbook-red-circles.jpg',
  print: '/odok/q4049.png',
  videoThumb: '/odok/study-room.jpg',
} as const;
