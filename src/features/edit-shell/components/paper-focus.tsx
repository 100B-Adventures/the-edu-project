'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Maximize2, Minimize2 } from 'lucide-react';

/** 종이 틀(NoteStageFrame)이 집중 상태를 머리 줄 안 단추에 전한다. 틀 밖에서는 null. */
export const PaperFocusContext = createContext<{
  focus: boolean;
  setFocus: (on: boolean) => void;
} | null>(null);

/** 머리 줄 안 어디서든 쓰는 집중 단추: 종이 틀 안이면 그린다. */
export const PaperFocusSlot = () => {
  const ctx = useContext(PaperFocusContext);
  if (!ctx || ctx.focus) return null;
  return (
    <PaperFocusButton
      onClick={() => {
        ctx.setFocus(true);
        showBottomToast(`집중: 메뉴를 치웠어요. 위 띠의 집중 끄기로 돌아와요`);
      }}
    />
  );
};

const STORAGE_KEY = 'odk.paper.focus';
const ATTR = 'data-paper-focus';

/**
 * 집중 모드(시안 _notekit.js setFocus, 공용 부품 paper-shell 부품 2).
 * 켜면 왼쪽 메뉴·위 막대·아래 탭(html[data-paper-focus] 가 [data-shell-chrome] 를 걷는다)과 이 머리 줄이 사라지고,
 * 위 가운데 얇은 줄(화면 이름 · 집중 끄기)만 남는다. 끄기 = 그 줄의 단추 · Esc. 켠 값은 기기에 저장한다.
 */
export const usePaperFocus = (enabled: boolean) => {
  const [focus, setFocusState] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === '1') setFocusState(true);
    } catch {
      /* 저장소를 못 읽으면 꺼진 채 시작한다 */
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    if (focus) root.setAttribute(ATTR, 'true');
    else root.removeAttribute(ATTR);
    return () => root.removeAttribute(ATTR);
  }, [enabled, focus]);

  const setFocus = useCallback((on: boolean) => {
    setFocusState(on);
    try {
      window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      /* 저장은 덤이다 */
    }
  }, []);

  useEffect(() => {
    if (!enabled || !focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocus(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, focus, setFocus]);

  return [focus, setFocus] as const;
};

/** 머리 줄 "집중" 단추(1280 미만은 아이콘만, 44×44). */
export const PaperFocusButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    type="button"
    variant="outlined"
    size="compact"
    aria-pressed={false}
    aria-label="집중"
    title="집중: 메뉴·머리줄을 치우고 종이만"
    data-testid="paper-focus-on"
    onClick={onClick}
    className="min-h-touch-min gap-2 rounded-full max-[1279px]:min-w-11 max-[1279px]:px-0"
  >
    <Maximize2
      size={18}
      aria-hidden
    />
    <span className="max-[1279px]:sr-only">집중</span>
  </Button>
);

/** 집중 중 위 가운데 얇은 줄. 화면 이름과 집중 끄기. */
export const PaperFocusStrip = ({
  label,
  onExit,
}: {
  label: string;
  onExit: () => void;
}) => (
  <div
    role="status"
    data-testid="paper-focus-strip"
    className={cn(
      'border-line-line1 shadow-odok-2 shell:h-10 fixed top-2 left-1/2 z-(--z-layer-dialog) flex h-12 -translate-x-1/2 items-center gap-2 rounded-full border bg-white/95 py-0 pr-1.5 pl-3.5 backdrop-blur-sm'
    )}
  >
    <b className="font-caption-heading text-text-main">{label}</b>
    <Button
      type="button"
      variant="primary"
      size="compact"
      aria-label="집중 끄기"
      data-testid="paper-focus-off"
      onClick={onExit}
      className="min-h-touch-min gap-1.5 rounded-full"
    >
      <Minimize2
        size={16}
        aria-hidden
      />
      집중 끄기
    </Button>
  </div>
);
