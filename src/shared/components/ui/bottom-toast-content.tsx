'use client';

import { useEffect, useRef, useState } from 'react';

import { X } from 'lucide-react';

/** 토스트 안의 한 번 누르는 동작(예: "되돌리기", "다시 시도"). 눌러도 토스트는 닫힌다. */
export type BottomToastAction = {
  label: string;
  onClick: () => void;
  testId?: string;
};

interface BottomToastContentProps {
  message: string;
  action?: BottomToastAction;
  closeToast?: () => void;
  /** 사진 알림이면 고른 사진·손잡이·빼기 메뉴와 안 겹치는 쪽(아래 또는 위)에 둔다. */
  avoidPhoto?: boolean;
  /** 닫기 X 를 두지 않는다. */
  plain?: boolean;
  /** 글에 초대 토큰 같은 값이 든 알림이다. 세션 녹화에서 가린다. */
  sensitive?: boolean;
}

/** 고른 사진 둘레에 비워 둘 폭: 손잡이(점 12px, 누르는 자리 44px)와 사진 위 메뉴(44px)가 들어간다. */
const PHOTO_ZONE_PAD = { top: 64, side: 24, bottom: 24 };
/** 위쪽에 둘 때의 맨 위 자리(머리줄 아래). */
const TOP_SLOT = 72;

const overlapArea = (
  a: DOMRect | { top: number; bottom: number; left: number; right: number },
  b: { top: number; bottom: number; left: number; right: number }
) =>
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) *
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));

/**
 * 사진 알림 자리 고르기. 기본은 아래(도구 막대 위). 그 자리가 고른 사진과 겹치면 위쪽 자리로 옮기고,
 * 위도 겹치면 겹침이 적은 쪽을 쓴다. 반환값은 아래 자리 기준 세로 이동량(px, 위로는 음수).
 */
const pickPhotoShift = (el: HTMLElement, currentShift: number): number => {
  const photo = document.querySelector<HTMLElement>(
    '[data-testid="note-photo"][data-selected="true"]'
  );
  if (!photo) return 0;
  const p = photo.getBoundingClientRect();
  const zone = {
    top: p.top - PHOTO_ZONE_PAD.top,
    bottom: p.bottom + PHOTO_ZONE_PAD.bottom,
    left: p.left - PHOTO_ZONE_PAD.side,
    right: p.right + PHOTO_ZONE_PAD.side,
  };
  const r = el.getBoundingClientRect();
  const baseTop = r.top - currentShift;
  const bottomRect = {
    top: baseTop,
    bottom: baseTop + r.height,
    left: r.left,
    right: r.right,
  };
  const bottomOverlap = overlapArea(bottomRect, zone);
  if (bottomOverlap === 0) return 0;
  const topRect = { ...bottomRect, top: TOP_SLOT, bottom: TOP_SLOT + r.height };
  const topOverlap = overlapArea(topRect, zone);
  return topOverlap < bottomOverlap ? TOP_SLOT - baseTop : 0;
};

const CloseButton = ({ closeToast }: { closeToast?: () => void }) => {
  return (
    <button
      type="button"
      onClick={closeToast}
      className="size-touch-min tablet:my-0 tablet:size-6 pointer-events-auto -my-2 -mr-2 inline-flex shrink-0 items-center justify-center text-white/60 hover:opacity-80"
      aria-label="닫기"
    >
      <X
        className="size-4"
        strokeWidth={2}
      />
    </button>
  );
};

export const BottomToastContent = ({
  message,
  action,
  closeToast,
  avoidPhoto,
  plain,
  sensitive,
}: BottomToastContentProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const shiftRef = useRef(0);
  shiftRef.current = shift;
  useEffect(() => {
    if (!avoidPhoto) {
      setShift(0);
      return;
    }
    let frame = 0;
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const next = pickPhotoShift(el, shiftRef.current);
      if (Math.abs(next - shiftRef.current) > 0.5) setShift(next);
    };
    // 사진이 그려진 뒤(두 프레임)와 창 크기·스크롤이 바뀔 때마다 다시 잰다.
    frame = requestAnimationFrame(() => {
      measure();
      frame = requestAnimationFrame(measure);
    });
    // 알림이 떠 있는 동안 사진을 옮기거나 키워도 따라간다(사진은 알림과 따로 움직이므로 주기로 다시 잰다).
    const timer = window.setInterval(measure, 150);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [avoidPhoto, message]);
  return (
    <div
      ref={ref}
      data-testid="bottom-toast"
      data-placement={shift < 0 ? 'top' : 'bottom'}
      style={shift ? { transform: `translateY(${shift}px)` } : undefined}
      className="bg-text-main shadow-odok-2 tablet:max-w-160 tablet:gap-2 pointer-events-none flex w-max max-w-[min(20.5rem,calc(100vw-2rem))] items-center gap-1 rounded-xl px-4 py-3"
    >
      <p
        className="min-w-0 flex-1 text-[0.90625rem] leading-normal font-bold break-words break-keep text-white"
        data-clarity-mask={sensitive || undefined}
      >
        {message}
      </p>
      {action && (
        <button
          type="button"
          data-testid={action.testId}
          onClick={() => {
            action.onClick();
            closeToast?.();
          }}
          className="min-h-touch-min font-label-heading text-odok-acc-line pointer-events-auto shrink-0 px-2 hover:opacity-80"
        >
          {action.label}
        </button>
      )}
      {!plain && <CloseButton closeToast={closeToast} />}
    </div>
  );
};
