'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { notifyDraftSaveFailed } from '@/features/unit-note/lib/ink-draft';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';

/** 눌러서 앱 안의 다른 화면으로 가는 링크면 그 주소. 새 창·내려받기·같은 주소는 아니다. */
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
 * 탭 닫기·새로 고침은 beforeunload 로 묻는다.
 */
export const useLeaveGuard = (dirty: boolean, keepDraft: () => unknown) => {
  const [pending, setPending] = useState<{
    link: HTMLAnchorElement | null;
  } | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const armed = useRef(false);
  const arm = useCallback(() => {
    window.history.pushState(window.history.state, '', window.location.href);
    armed.current = true;
  }, []);

  useEffect(() => {
    if (dirty && !armed.current) arm();
  }, [dirty, arm]);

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
      if (!dirtyRef.current) return;
      const link = leavingLink(event);
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ link });
    };
    const onPop = () => {
      if (!armed.current) return;
      armed.current = false;
      // 그 사이 저장했으면 묻지 않고 한 번 더 뒤로 간다.
      if (dirtyRef.current) setPending({ link: null });
      else window.history.back();
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  const stay = () => {
    setPending(null);
    if (!armed.current) arm();
  };
  const leave = async () => {
    const link = pending?.link;
    setPending(null);
    try {
      await keepDraft();
    } catch {
      notifyDraftSaveFailed();
    }
    armed.current = false;
    dirtyRef.current = false;
    // 잡아 둔 링크를 다시 누른다(dirtyRef 를 내렸으니 이번에는 그대로 지나간다).
    if (link) link.click();
    else window.history.back();
  };

  return (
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
          지금 나가면 이번에 쓴 노트가 사라져요. 이 기기에 임시로 남겨 두면
          다음에 이어 쓸 수 있어요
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
};
