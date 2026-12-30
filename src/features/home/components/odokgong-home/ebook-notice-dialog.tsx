'use client';

import { useEffect, useLayoutEffect, useState } from 'react';

import Link from 'next/link';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { Ticket, X } from 'lucide-react';

import { EBOOK_NOTICE } from '../../content/odokgong-home';
import { useEbookOwnedQuery } from './use-ebook-owned-query';

const STORAGE_KEY = 'odok.home.ebook-notice.hide-until';
const CLOSED_KEY = 'odok.home.ebook-notice.closed';
const DAY_MS = 24 * 60 * 60 * 1000;

/** 저장(또는 읽기)이 막힌 브라우저에서 닫은 기록(화면 이동 사이에만 남는다). */
const closedInMemory = new Set<string>();

/**
 * 이번 방문(같은 탭 세션)에서 이 사람에게 이미 띄웠는가(A016). 사람(viewer)이 바뀌면 다시 보인다.
 * 날짜 기준은 시안·유저플로우에 '그 방문 동안'만 있어 따로 두지 않는다.
 */
const readClosed = (viewer: string) => {
  try {
    return (
      closedInMemory.has(viewer) ||
      window.sessionStorage.getItem(`${CLOSED_KEY}:${viewer}`) === '1'
    );
  } catch {
    return closedInMemory.has(viewer);
  }
};

const writeClosed = (viewer: string) => {
  try {
    window.sessionStorage.setItem(`${CLOSED_KEY}:${viewer}`, '1');
  } catch {
    closedInMemory.add(viewer);
  }
};

const readHidden = () => {
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
};

const writeHidden = (days: number) => {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      String(Date.now() + days * DAY_MS)
    );
  } catch {
    /* 저장이 막혀도 이번 방문 닫기 기록(writeClosed)은 남는다 */
  }
};

/**
 * 첫 진입 전자책 안내 창(시안 3.1.9 home.html `.pp.a` 가운데 창, AC-63b).
 * 1:1 경로(entry=lesson)와 공유 링크(ref)로 들어오면 뜨지 않고, "7일 동안 보지 않기"를 누르면 7일 동안 숨는다.
 * 공개 카탈로그에 전자책 상품이 없으면(id null · 조회 실패) 뜨지 않는다. 받을 전자책이 없는데 '전자책 받기'를 보이면 안 된다(12-20 운영).
 */
export const EbookNoticeDialog = ({
  enabled = true,
  viewer = 'guest',
}: {
  enabled?: boolean;
  /** 띄운 기록을 나눠 두는 사람. 비회원은 'guest', 회원은 회원 번호. */
  viewer?: string;
}) => {
  const [open, setOpen] = useState(false);
  const catalog = useQuery({
    queryKey: ['home', 'catalog'],
    queryFn: () => slice3Repository.publicCatalog(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const ebookOffered = catalog.isSuccess && catalog.data?.ebookCourseId != null;

  useEffect(() => {
    if (!enabled || !ebookOffered) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('entry') || params.get('ref')) return;
    if (readHidden() || readClosed(viewer)) return;
    // 닫지 않고 '전자책 받기'·뒤로·새로고침으로 떠나도 그 방문에는 다시 띄우지 않는다(A016).
    writeClosed(viewer);
    setOpen(true);
  }, [enabled, ebookOffered, viewer]);

  // 모달은 Esc 로도 닫힌다(A016). 닫기·바깥 누르기와 같은 동작이다.
  // 창이 그려진 뒤에 달면(useEffect) 뜬 직후의 Esc 가 버려지므로 그리는 것과 같은 때에 단다.
  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      writeClosed(viewer);
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, viewer]);

  if (!open) return null;
  const close = (days = 0) => {
    if (days > 0) writeHidden(days);
    writeClosed(viewer);
    setOpen(false);
  };

  return (
    <div data-testid="home-ebook-notice">
      <div
        aria-hidden="true"
        className="bg-gray-12/48 fixed inset-0 z-60"
        onClick={() => close()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="전자책 안내"
        className="rounded-odok-panel fixed top-1/2 left-1/2 z-61 max-h-[70vh] w-[min(25rem,calc(100%-2.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-auto bg-white"
      >
        {/* 시안 home.html:234·298: 칸은 격자 가운데 맞춤, 그림은 폭 100% 로 두고 넘치는 아래쪽은 칸이 자른다(표지가 칸 가득) */}
        <div className="bg-gray-2 grid h-[min(16.25rem,30vh)] place-items-center overflow-hidden p-4">
          <OdokImage
            src={ODOK_ASSETS.illust.ebookHero}
            alt={EBOOK_NOTICE.imageAlt}
            className="h-auto w-full"
          />
        </div>
        <Button
          type="button"
          variant="unstyled"
          size="icon"
          aria-label="닫기"
          className="size-touch-min absolute top-2 right-2 grid place-items-center rounded-full bg-white/90"
          onClick={() => close()}
        >
          <X
            size={20}
            aria-hidden="true"
          />
        </Button>
        <div className="gap-content-gap flex flex-col px-5 pt-4 pb-2">
          <span className="font-caption-heading text-orange-11 bg-orange-1 rounded-pill inline-flex min-h-7 items-center gap-1.5 self-start px-3">
            <Ticket
              size={16}
              aria-hidden="true"
            />
            {EBOOK_NOTICE.tag}
          </span>
          <h2 className="font-headline1-heading text-text-main">
            {EBOOK_NOTICE.title}
          </h2>
          <p className="font-body1-normal text-gray-10 font-semibold">
            {EBOOK_NOTICE.sub}
          </p>
          <Link
            href="/checkout?p=ebook"
            data-testid="home-ebook-notice-cta"
            className="min-h-control-lg rounded-pill bg-odok-cta font-label-heading inline-flex items-center justify-center text-white"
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

/**
 * 로그인한 학생용: 전자책을 이미 산 회원에게만 안 뜬다(PRD U1-1). 서재 조회가 끝나 비어 있을 때만 연다.
 * 서재 조회가 실패하면 열지 않는다(산 사람에게 잘못 띄우는 쪽이 더 나쁘다).
 */
export const MemberEbookNotice = ({ viewer }: { viewer?: string }) => {
  const library = useEbookOwnedQuery();
  return (
    <EbookNoticeDialog
      viewer={viewer}
      enabled={library.isSuccess && library.data.length === 0}
    />
  );
};
