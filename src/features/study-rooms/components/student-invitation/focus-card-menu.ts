/**
 * 카드의 더 보기 메뉴 항목은 메뉴와 함께 사라진다. 창을 닫으면 돌아갈 자리를 메뉴 단추로 먼저 옮긴다.
 * 같은 수업의 카드가 여러 장일 수 있어 누른 항목이 든 카드 안에서 찾는다.
 */
export const focusCardMenu = (item: Element) =>
  item
    .closest('article')
    ?.querySelector<HTMLElement>('[data-room-menu]')
    ?.focus();
