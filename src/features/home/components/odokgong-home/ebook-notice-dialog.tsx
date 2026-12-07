'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { X } from 'lucide-react';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';

import { EBOOK_NOTICE } from '../../content/odokgong-home';

const STORAGE_KEY = 'odok.home.ebook-notice.hide-until';
const DAY_MS = 24 * 60 * 60 * 1000;

const readHidden = () => {
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
};

const writeHidden = (days: number) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Date.now() + days * DAY_MS));
  } catch {
    /* 저장이 막혀도 이번 방문에서만 닫힌다 */
  }
};

/**
 * 첫 진입 전자책 안내 창(시안 3.1.9 home.html `.pp.a` 가운데 창, AC-63b).
 * 1:1 경로(entry=lesson)와 공유 링크(ref)로 들어오면 뜨지 않고, "7일 동안 보지 않기"를 누르면 7일 동안 숨는다.
 */
export const EbookNoticeDialog = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('entry') || params.get('ref')) return;
    if (readHidden()) return;
    setOpen(true);
  }, []);

  if (!open) return null;
  const close = (days = 0) => {
    if (days > 0) writeHidden(days);
    setOpen(false);
  };

  return (
    <div data-testid="home-ebook-notice">
      <div
        aria-hidden="true"
        className="fixed inset-0 z-60 bg-black/50"
        onClick={() => close()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="전자책 안내"
        className="rounded-odok-panel fixed top-1/2 left-1/2 z-61 max-h-[70vh] w-[min(25rem,calc(100%-2.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-auto bg-white"
      >
        <div className="bg-gray-1 flex h-[min(16.25rem,30vh)] items-center justify-center p-4">
          <OdokImage
            src={ODOK_ASSETS.illust.ebookHero}
            alt={EBOOK_NOTICE.imageAlt}
            className="h-full w-auto object-contain"
          />
        </div>
        <Button
          type="button"
          variant="unstyled"
          size="icon"
          aria-label="닫기"
          className="absolute top-2 right-2 rounded-full bg-white/90"
          onClick={() => close()}
        >
          <X
            size={20}
            aria-hidden="true"
          />
        </Button>
        <div className="gap-content-gap flex flex-col px-5 pt-4 pb-2">
          <span className="font-label-heading text-orange-11">
            {EBOOK_NOTICE.tag}
          </span>
          <h2 className="font-headline2-heading text-text-main">
            {EBOOK_NOTICE.title}
          </h2>
          <p className="font-body1-normal text-gray-10">{EBOOK_NOTICE.sub}</p>
          <Link
            href="/ebook"
            className="min-h-control-lg rounded-pill bg-orange-9 font-label-heading inline-flex items-center justify-center text-white"
          >
            {EBOOK_NOTICE.cta}
          </Link>
        </div>
        <div className="border-line-line1 flex justify-between border-t px-3">
          <Button
            type="button"
            variant="unstyled"
            className="min-h-touch-min font-body2-heading text-gray-10 underline"
            onClick={() => close(7)}
          >
            {EBOOK_NOTICE.snooze}
          </Button>
          <Button
            type="button"
            variant="unstyled"
            className="min-h-touch-min font-body2-heading text-gray-10 underline"
            onClick={() => close()}
          >
            닫기
          </Button>
        </div>
      </div>
    </div>
  );
};
