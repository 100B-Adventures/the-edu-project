/** 화면 위에 덮인 창(사진 확대·모달·펼친 대화상자)이 있는가. 있으면 Esc 는 그 창의 것이다. */
export const hasModalLayer = () =>
  document.querySelector(
    '[role=dialog][aria-modal=true], [role=dialog][data-state=open]'
  ) !== null;
