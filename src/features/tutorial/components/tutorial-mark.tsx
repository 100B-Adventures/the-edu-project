'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Box = { left: number; top: number; width: number; height: number };

/** 화면에 보이는 첫 대상의 자리. 창·시트 같은 다른 것에 가려졌으면 없는 것으로 본다. */
const findBox = (selector: string): Box | null => {
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const top = document.elementFromPoint?.(
      rect.left + rect.width / 2,
      rect.top + Math.min(rect.height / 2, 24)
    );
    // 화면 밖(스크롤 전)이면 top 이 없다. 그때는 그대로 그려 두고 스크롤하면 따라간다.
    if (top && !element.contains(top)) continue;
    const { left, width, height } = rect;
    return { left, top: rect.top, width, height };
  }
  return null;
};

const same = (a: Box | null, b: Box | null) =>
  a?.left === b?.left &&
  a?.top === b?.top &&
  a?.width === b?.width &&
  a?.height === b?.height;

/** 누를 곳 표시(시안 _tut.js .tring 테두리 + .tdot 점, A199·A221). 누름은 아래 요소로 그대로 지나간다. */
export const TutorialMark = ({ selector }: { selector: string }) => {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const measure = () => {
      const next = findBox(selector);
      setBox((current) => (same(current, next) ? current : next));
    };
    measure();
    const timer = window.setInterval(measure, 300);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [selector]);

  if (!box) return null;
  return createPortal(
    <div
      aria-hidden="true"
      data-testid="tutorial-mark"
      className="pointer-events-none fixed z-(--z-layer-disclosure) [body[data-note-photo-editing]_&]:invisible [html[data-paper-focus]_&]:hidden [html[data-solve-full]_&]:hidden"
      style={box}
    >
      <span className="border-odok-acc ring-odok-acc/15 rounded-card absolute -inset-1.5 animate-pulse border-2 ring-6 motion-reduce:animate-none" />
      <span className="bg-odok-acc-deep ring-odok-acc-deep/20 absolute -top-1.5 -right-2.5 size-3.5 animate-pulse rounded-full ring-5 motion-reduce:animate-none" />
    </div>,
    document.body
  );
};
