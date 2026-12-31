'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { notifyDraftSaveFailed } from '@/features/unit-note/lib/ink-draft';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';

/** 덧쌓은 기록 칸의 표시(뒤로 가기를 잡는 칸). */
const MARK = 'noteLeaveGuard';
const onGuardEntry = () =>
  Boolean((window.history.state as Record<string, unknown> | null)?.[MARK]);

/** 눌러서 앱 안의 다른 화면으로 가는 링크. 새 창·내려받기·같은 주소는 아니다. */
const leavingLink = (event: MouseEvent): HTMLAnchorElement | null => {
  if (event.button !== 0 || event.defaultPrevented) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return null;
  const link = (event.target as Element | null)?.closest?.('a[href]');
  if (!(link instanceof HTMLAnchorElement)) return null;
  if (link.hasAttribute('download') || (link.target && link.target !== '_self'))
    return null;
  const url = new URL(link.href, window.location.href);
  const here = new URL(window.location.href);
  if (url.origin !== here.origin) return null;
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return link;
};

/**
 * 저장하지 않은 채 앱 안에서 나가려 할 때 묻는다(PRD AC-73f, 시안 _edge.js E-NWR-5).
 * 링크(메뉴·머리 뒤로)는 누름을 먼저 잡고, 브라우저 뒤로 가기는 같은 주소의 기록을 하나 더 쌓아 잡는다.
 * 쌓은 칸은 저장했거나 나갈 때 release() 로 먼저 걷는다. 남기면 뒤로 가기가 쓰기 화면으로 되돌아오거나 한 번 헛돈다.
 * 탭 닫기·새로 고침은 beforeunload 로 묻는다.
 */
export const useLeaveGuard = (
  dirty: boolean,
  keepDraft: () => unknown,
  /** 이 기기에 초안을 남길 수 있는가. */
  canKeep = true
) => {
  const [pending, setPending] = useState<{
    link: HTMLAnchorElement | null;
  } | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const armed = useRef(false);
  const leaving = useRef(false);
  const releasing = useRef<Promise<void> | null>(null);

  const arm = useCallback(() => {
    if (!onGuardEntry())
      window.history.pushState(
        { ...window.history.state, [MARK]: true },
        '',
        window.location.href
      );
    armed.current = true;
  }, []);

  /** 덧쌓은 칸을 걷는다. 끝난 뒤에 router 이동을 해야 한다. */
  const release = useCallback((): Promise<void> => {
    if (releasing.current) return releasing.current;
    // 덧쌓은 칸 위로 다른 주소가 쌓였으면(같은 화면의 다른 핀 알림) 뒤로 가지 않는다. 가면 방금 온 주소가 되돌아간다.
    const onTop = onGuardEntry();
    armed.current = false;
    if (!onTop) return Promise.resolve();
    releasing.current = new Promise<void>((resolve) => {
      let timer = 0;
      const done = () => {
        window.removeEventListener('popstate', done);
        window.clearTimeout(timer);
        releasing.current = null;
        resolve();
      };
      window.addEventListener('popstate', done);
      timer = window.setTimeout(done, 1000);
      window.history.back();
    });
    return releasing.current;
  }, []);

  useEffect(() => {
    if (!dirty) {
      void release();
      return;
    }
    if (releasing.current)
      void releasing.current.then(() => {
        if (dirtyRef.current) arm();
      });
    else arm();
  }, [dirty, arm, release]);

  // 탭 닫기·새로 고침은 브라우저 확인 창.
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!dirtyRef.current || leaving.current) return;
      const link = leavingLink(event);
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ link });
    };
    const onPop = () => {
      // release() 가 부른 뒤로 가기는 여기서 볼 일이 없다.
      if (releasing.current || leaving.current || !armed.current) return;
      armed.current = false;
      if (!dirtyRef.current) {
        window.history.back();
        return;
      }
      // 창이 떠 있는 동안 한 번 더 눌러도 묻도록 바로 다시 쌓는다.
      arm();
      setPending({ link: null });
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
    };
  }, [arm]);

  const stay = () => {
    setPending(null);
  };
  const leave = async () => {
    const link = pending?.link;
    setPending(null);
    try {
      await keepDraft();
    } catch {
      notifyDraftSaveFailed();
    }
    leaving.current = true;
    await release();
    // 잡아 둔 링크를 다시 누른다. 창이 뜨며 사라진 링크(떠 있는 창 안)는 주소로 간다.
    if (!link) window.history.back();
    else if (link.isConnected) link.click();
    else window.location.assign(link.href);
    leaving.current = false;
  };

  const dialog = (
    <Dialog
      isOpen={pending !== null}
      onOpenChange={(open) => !open && stay()}
    >
      <Dialog.Content
        className="max-w-100! gap-3 p-6"
        data-testid="note-leave-confirm"
      >
        <Dialog.Title className="font-headline2-heading">
          저장하지 않은 내용이 있어요
        </Dialog.Title>
        <Dialog.Description className="font-body2-normal text-gray-9">
          {canKeep
            ? '지금 나가면 이번에 쓴 노트가 사라져요. 이 기기에 임시로 남겨 두면 다음에 이어 쓸 수 있어요'
            : '지금 나가면 이번에 쓴 노트가 사라져요. 이 기기에는 임시로 남길 수 없어요. 저장한 뒤에 나가 주세요'}
        </Dialog.Description>
        <div className="mt-2 flex justify-end gap-2">
          <Button
            type="button"
            variant="outlined"
            size="compact"
            onClick={() => void leave()}
          >
            그냥 나가기
          </Button>
          <Button
            type="button"
            size="compact"
            onClick={stay}
          >
            계속 쓰기
          </Button>
        </div>
      </Dialog.Content>
    </Dialog>
  );
  return { dialog, release };
};
