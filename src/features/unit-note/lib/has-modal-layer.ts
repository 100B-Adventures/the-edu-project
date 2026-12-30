/** 화면 위에 덮인 창(사진 확대·모달·펼친 대화상자)이 있는가. 있으면 Esc 는 그 창의 것이다. */
export const hasModalLayer = () =>
  document.querySelector(
    '[role=dialog][aria-modal=true], [role=dialog][data-state=open]'
  ) !== null;

/**
 * 노트 화면에서 말풍선·떠 있는 창보다 위에 열린 것(사진 확대·크게 보기·모달, 쪽 메뉴, 휴대폰의 쪽 목록 시트).
 * Esc 는 그쪽이 먼저다.
 */
export const hasNoteUpperLayer = () =>
  hasModalLayer() ||
  document.querySelector('[data-testid=note-page-menu]') !== null ||
  (window.innerWidth < 1024 &&
    document.querySelector('[data-testid=note-page-list]') !== null);

/**
 * 이 창이 받을 Esc 인가. 다른 창이 이미 썼거나(preventDefault), 글을 쓰는 칸에서 누른 것은 아니다
 * (입력 중에 창이 닫혀 쓴 것이 사라지지 않게).
 */
export const isDismissKey = (event: KeyboardEvent) =>
  event.key === 'Escape' &&
  !event.defaultPrevented &&
  !event.isComposing &&
  !(
    event.target instanceof HTMLElement &&
    event.target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable=false])'
    )
  );
