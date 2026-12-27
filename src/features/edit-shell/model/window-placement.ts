const dockedRect = () => {
  const rect = document
    .querySelector<HTMLElement>('[data-testid="docked-stack"]')
    ?.getBoundingClientRect();
  return rect && rect.width > 0 ? rect : null;
};

/** 문제 칸 위에 둘 수 없을 때의 x 도 붙은 칸 왼쪽에 둔다(화면이 연 창이 붙여 둔 창을 덮지 않게). */
export const leftOfDocked = (x: number, width: number) => {
  const docked = dockedRect();
  return docked
    ? Math.max(16, Math.min(x, Math.round(docked.left - width - 8)))
    : x;
};

/**
 * 해설 창의 문제 칸 위 자리(정의서 day.solnote N2, 시안 solve.html:877). 처음 뜰 때와 다시 열 때가 같이 쓴다.
 * 문제 칸이 안 보이는 폭(1023 이하·풀이 크게)에서는 null.
 */
export const overProblemPlacement = () => {
  const rect = document
    .querySelector<HTMLElement>('[data-testid="solve-problem"]')
    ?.getBoundingClientRect();
  if (window.innerWidth < 1024 || !rect || rect.width < 200) return null;
  // 붙은 창이 있어 문제 칸이 376(최소 360 + 16)보다 좁을 때만 최소 360 대신 '문제 칸 −16' 에 맞춘다(off-prototype-additions.md).
  const squeezed = rect.width < 376 && dockedRect() !== null;
  return {
    // 시안 해설 창은 문제 칸 오른쪽 끝에 붙는 약 440 폭 창이다(1024·1440 그림 모두 같은 폭).
    x: Math.round(rect.right - Math.min(440, rect.width - 16) - 8),
    y: 84,
    // 정의서 day.solnote N2: 폭 최소 360(문제 칸 폭 − 16). 1024 의 좁은 문제 칸에서 풀이 칸을 약간 덮는 것은 off-prototype-additions.md.
    width: squeezed
      ? Math.round(rect.width - 16)
      : Math.max(360, Math.min(440, Math.round(rect.width - 16))),
    height: Math.min(
      600,
      // 시안 clean-frame 해설 창 높이 420. 문제 칸이 짧아도 창이 낮아지지 않게 한다.
      Math.max(420, Math.round(rect.height) - 180),
      window.innerHeight - 180
    ),
  };
};
