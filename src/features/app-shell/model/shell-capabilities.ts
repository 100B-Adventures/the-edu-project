/**
 * 오독공 앱 틀 능력 상수(FDD v3.0.2 §4.1).
 * 조각 2·3 이 아직 만들지 않은 화면으로 가는 메뉴·탭·칩이 죽은 버튼으로 남지 않게,
 * false 인 능력은 그리지 않는다. 각 조각 PR 이 해당 값을 true 로 바꾼다(환경변수 아님).
 */
export const SHELL_CAPABILITIES = {
  schedule: true,
  pins: true,
  program: true,
  // S5/S6 source candidate lands with its backend contract. Stage stays unchanged until the parent lands both trees.
  levelTest: true,
  ebookLibrary: true,
  bestNotes: true,
  declarations: true,
  homeReviews: false,
  // D-142: 공개 홈 선생님 영상은 실제 영상 데이터가 있을 때만 그린다. 지금은 영상 테이블·공개 메타가 없어 0건이라 숨긴다.
  homeVideos: false,
  phoneLogin: false,
} as const;

export type ShellCapability = keyof typeof SHELL_CAPABILITIES;
