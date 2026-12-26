/** 손바닥 판정: 접촉이 넓으면 무시(FDD §7.3). 환경이 값을 못 주면(0) 이 규칙을 건너뛴다. */
const PALM_AREA_PX2 = 1600;
/** 펜이 최근 이 시간 안에 닿았으면 손가락은 모두 무시(손바닥 오작동의 1차 방어). */
const PEN_RECENT_MS = 500;

/** 지금 닿아 있는 손가락과 펜을 센다. 펜이 닿아 있는 동안의 손 접촉은 손바닥으로 본다. */
export const createPointerContacts = () => {
  const touches = new Set<number>();
  const pens = new Set<number>();
  // 펜의 마지막 접촉·움직임 시각.
  let lastPenAt = Number.NEGATIVE_INFINITY;

  const up = (e: PointerEvent) => {
    // 손가락은 획을 버리며 capture 를 풀 때도 lostpointercapture 가 온다(아직 닿아 있다). 펜만 받는다.
    if (e.type === 'lostpointercapture' && e.pointerType !== 'pen') return;
    if (e.pointerType === 'touch') touches.delete(e.pointerId);
    if (e.pointerType === 'pen') pens.delete(e.pointerId);
  };

  return {
    up,
    /** 닿음을 적는다. 둘째 손가락이면 true(쓰던 것을 버릴 차례). */
    down: (e: PointerEvent): boolean => {
      // 첫 접촉(isPrimary)이면 남은 번호는 뗌을 놓친 것이다.
      if (e.pointerType === 'pen') {
        lastPenAt = performance.now();
        if (e.isPrimary) pens.clear();
        pens.add(e.pointerId);
        return false;
      }
      if (e.pointerType !== 'touch' || pens.size > 0) return false;
      if (e.isPrimary) touches.clear();
      touches.add(e.pointerId);
      return touches.size >= 2;
    },
    penMoved: () => {
      lastPenAt = performance.now();
    },
    pinching: () => touches.size >= 2,
    /** 이 손 접촉으로 써도 되는가. */
    acceptsTouch: (e: PointerEvent): boolean => {
      if (pens.size > 0) return false;
      if (e.width > 0 && e.height > 0 && e.width * e.height > PALM_AREA_PX2)
        return false;
      return performance.now() - lastPenAt >= PEN_RECENT_MS;
    },
    /** 뗌을 받는다. 화면 어디에서 떼도 받게 window 에 건다. */
    listen: () => {
      const types = [
        'pointerup',
        'pointercancel',
        'lostpointercapture',
      ] as const;
      for (const type of types) window.addEventListener(type, up, true);
      return () => {
        for (const type of types) window.removeEventListener(type, up, true);
      };
    },
  };
};
