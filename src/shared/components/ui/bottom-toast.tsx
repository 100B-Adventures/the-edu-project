import { toast } from 'react-toastify';

import { PHOTO_EDITING_FLAG, holdBodyFlag } from '@/shared/lib/body-flag';

import {
  type BottomToastAction,
  BottomToastContent,
} from './bottom-toast-content';

export type { BottomToastAction };

/**
 * 하단 알림은 한 번에 하나만 뜬다(회장 12-17 사진 알림 지적, 스테이징 12-18 1024: 세 개가 쌓여 '붙였어요'가 안 닫힘).
 * 새 알림은 떠 있는 알림을 닫고 새로 띄우지 않고 그 자리에서 내용만 바꾸며, 닫히는 시각은 여기서 직접 잡는다
 * (라이브러리 진행 막대 시계는 알림을 갱신해도 다시 시작하지 않아, 올리는 중 알림이 '붙였어요'로 바뀐 뒤 안 닫혔다).
 */
let liveToastId: string | null = null;
let liveOwner: string | undefined;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
let releasePhotoFlag: (() => void) | null = null;
let toastSeq = 0;
/** 남겨 둘 알림(`keep`): 다른 알림이 자리를 가져가도 그 알림이 닫히면 다시 띄운다. */
let held: { message: string; options: ToastOptions } | null = null;
let liveIsHeld = false;

/** 떠 있던 알림이 닫힌 뒤에 부른다. 남겨 둔 알림이 있으면 다시 띄운다. */
const restoreHeld = () => {
  if (held) showBottomToast(held.message, held.options);
};

const clearTimer = () => {
  if (closeTimer) clearTimeout(closeTimer);
  closeTimer = null;
};

const dropPhotoFlag = () => {
  releasePhotoFlag?.();
  releasePhotoFlag = null;
};

const slotClassName = (aboveTools?: boolean, aboveTabBar?: boolean) => {
  const margin = aboveTools
    ? '!mb-28 max-shell:!mb-[calc(var(--spacing-odok-tabbar-total)+var(--note-bar-h,3.5rem)+6.5rem)]'
    : aboveTabBar
      ? 'shell:!mb-20 max-shell:!mb-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+0.5rem)]'
      : '!mb-20 max-shell:!mb-16';
  return `!flex !justify-center !bg-transparent !shadow-none !p-0 !min-h-0 !pointer-events-none tablet:!w-auto ${margin}`;
};

type ToastOptions = {
  aboveTools?: boolean;
  /** 사진 알림이다. 떠 있는 동안 튜토리얼 카드를 가려 알림·손잡이를 가리지 않게 하고, 고른 사진과 겹치면 위쪽에 둔다. */
  photo?: boolean;
  action?: BottomToastAction;
  /** 화면 아래에 붙은 것을 덮지 않게 올린다: 1023 이하 탭 막대 위, 1024 이상 입력줄 위(시안 toast bottom 80). */
  aboveTabBar?: boolean;
  /** true 면 닫기 X 없는 짧은 알림(시안 _shell.js toast). 3초 뒤 저절로 닫힌다. */
  plain?: boolean;
  /** 알림을 부른 쪽 이름. dismissBottomToast(id) 로 그 쪽이 띄운 알림만 닫는다(알림은 항상 하나뿐이다). */
  toastId?: string;
  /** true 면 저절로 닫히지 않는다(올리는 중처럼 끝이 오면 새 알림이 바꿔 닫는 알림). */
  persist?: boolean;
  /** true 면 다른 알림이 덮어도 다시 띄운다. 학생이 닫거나 dismissBottomToast(toastId) 를 부르면 끝난다. */
  keep?: boolean;
  /** true 면 알림 글을 세션 녹화에서 가린다. */
  sensitive?: boolean;
};

/**
 * aboveTools: 쓰기 도구 막대(저장 단추 포함)가 아래에 떠 있는 화면에서 막대를 가리지 않게 알림을 그 위로 올린다
 * (스테이징 실측 12-17: 첫 펜 접촉 알림이 막대를 가렸다).
 */
export const showBottomToast = (
  message: string,
  options: ToastOptions = {}
) => {
  if (options.keep) held = { message, options };
  liveIsHeld = Boolean(options.keep);
  const reuse = liveToastId !== null && toast.isActive(liveToastId);
  if (!reuse) toastSeq += 1;
  const id = reuse ? (liveToastId as string) : `bottom-toast-${toastSeq}`;
  const render = ({ closeToast }: { closeToast?: () => void }) => (
    <BottomToastContent
      message={message}
      action={options.action}
      // 시안 _shell.js toast 에는 닫기 X 가 없다. 저절로 안 닫히는 알림만 X 를 둔다(갇히지 않게).
      plain={options.plain ?? !options.persist}
      closeToast={() => {
        // 닫는 동안 오는 새 알림이 사라지는 알림에 얹히지 않게 자리를 먼저 비운다.
        const wasLive = liveToastId === id;
        if (wasLive) {
          liveToastId = null;
          liveOwner = undefined;
          clearTimer();
          dropPhotoFlag();
        }
        closeToast?.();
        if (!wasLive) return;
        // 남겨 둔 알림을 학생이 직접 닫았으면 끝이다. 다른 알림을 닫은 것이면 다시 띄운다.
        if (liveIsHeld) held = null;
        else restoreHeld();
      }}
      avoidPhoto={options.photo}
      sensitive={options.sensitive}
    />
  );
  const duration = options.action ? 8000 : 3000;
  clearTimer();
  // 사진 알림 표식: 사진 알림이 떠 있는 동안만 켠다. 사진이 아닌 알림으로 바뀌면 끈다.
  if (options.photo) {
    if (!releasePhotoFlag) releasePhotoFlag = holdBodyFlag(PHOTO_EDITING_FLAG);
  } else {
    dropPhotoFlag();
  }
  liveOwner = options.toastId;
  if (reuse) {
    toast.update(id, {
      render,
      autoClose: false,
      className: slotClassName(options.aboveTools, options.aboveTabBar),
      containerId: 'bottom-center',
    });
  } else {
    // 닫기 단추는 알림 안(BottomToastContent)에 하나만 둔다. 라이브러리 기본 단추까지 더하면 X 가 둘 나온다.
    liveToastId = id;
    toast(render, {
      containerId: 'bottom-center',
      toastId: id,
      position: 'bottom-center',
      hideProgressBar: true,
      autoClose: false,
      onClose: () => {
        if (liveToastId !== id) return;
        liveToastId = null;
        liveOwner = undefined;
        clearTimer();
        dropPhotoFlag();
      },
      className: slotClassName(options.aboveTools, options.aboveTabBar),
      closeButton: false,
    });
  }
  if (!options.persist) {
    closeTimer = setTimeout(() => {
      if (liveToastId === id) {
        // 닫는 동안 오는 새 알림이 사라지는 알림에 얹히지 않게 지금 자리를 비운다.
        liveToastId = null;
        liveOwner = undefined;
        dropPhotoFlag();
        toast.dismiss({ id, containerId: 'bottom-center' });
        restoreHeld();
      }
    }, duration);
  }
};

/** 그 이름으로 띄운 알림이 떠 있으면 닫는다. */
export const dismissBottomToast = (toastId: string) => {
  if (held?.options.toastId === toastId) held = null;
  if (!liveToastId || liveOwner !== toastId) return;
  const id = liveToastId;
  clearTimer();
  liveToastId = null;
  liveOwner = undefined;
  dropPhotoFlag();
  toast.dismiss({ id, containerId: 'bottom-center' });
};
