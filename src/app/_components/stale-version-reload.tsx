'use client';

import { useEffect, useRef, useState } from 'react';

import { usePathname } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { APP_VERSION_IDENTITY } from '@/shared/lib/app-version';
import {
  RELOAD_MARK_KEY,
  shouldReloadForVersion,
  toIdentity,
} from '@/shared/lib/stale-version';

const MIN_CHECK_INTERVAL_MS = 30_000;
const POLL_INTERVAL_MS = 5 * 60_000;

/**
 * 새 배포가 나오면 떠 있던 화면을 새 버전으로 바꾼다.
 * 화면을 옮길 때는 한 번 새로고침한다. 그 화면에 머무는 동안(다시 앞으로 올 때·5분마다)은
 * 쓰던 글이 사라지지 않게 새로고침하지 않고 버튼만 보인다.
 */
export function StaleVersionReload() {
  const pathname = usePathname();
  const lastCheckRef = useRef(0);
  const staleRef = useRef(false);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;

    const check = async (moved: boolean) => {
      const now = Date.now();
      // 새 판이 있는 것을 이미 알면, 옮길 때는 간격 제한 없이 바꾼다.
      if (
        moved &&
        !staleRef.current &&
        now - lastCheckRef.current < MIN_CHECK_INTERVAL_MS
      )
        return;
      lastCheckRef.current = now;
      try {
        const res = await fetch('/version.json', { cache: 'no-store' });
        if (!res.ok) return;
        const server = await res.json();
        let mark: string | null = null;
        try {
          mark = sessionStorage.getItem(RELOAD_MARK_KEY);
        } catch {}
        if (!shouldReloadForVersion(APP_VERSION_IDENTITY, server, mark)) return;
        if (!moved) {
          staleRef.current = true;
          setStale(true);
          return;
        }
        try {
          sessionStorage.setItem(RELOAD_MARK_KEY, toIdentity(server) ?? '');
        } catch {}
        window.location.reload();
      } catch {
        // 오프라인·네트워크 실패는 무시한다.
      }
    };

    void check(true);

    const onVisible = () => {
      if (document.visibilityState === 'visible') void check(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    const timer = window.setInterval(() => void check(false), POLL_INTERVAL_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
      window.clearInterval(timer);
    };
  }, [pathname]);

  if (!stale) return null;

  return (
    <div
      role="status"
      data-testid="new-version-notice"
      className="rounded-card shadow-popover border-gray-3 p-card-pad gap-block-gap fixed inset-x-0 bottom-24 z-(--z-layer-loading) mx-auto flex w-fit items-center border bg-white"
    >
      <span className="font-body2-heading text-text-main">
        새 버전이 나왔어요
      </span>
      <Button
        variant="secondary"
        size="compact"
        onClick={() => window.location.reload()}
      >
        새로고침
      </Button>
    </div>
  );
}
