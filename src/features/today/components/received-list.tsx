'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import type { TodayReceivedItem } from '@/entities/shell';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { PinIcon } from '@/shared/components/icons';
import { Skeleton } from '@/shared/components/loading';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants/route';
import axios from 'axios';
import { ChevronRight } from 'lucide-react';

import { hrefOfTodayLink } from '../model/today-link';

type ReceivedListProps = {
  items: TodayReceivedItem[];
  /** 받아 오지 못했을 때(시안 E-TDY-1). 다시 부르는 함수가 있으면 "다시" 버튼을 준다. */
  isError?: boolean;
  /** 실패한 요청의 오류. 403(역할·트랙)과 404(남의 것)를 안내 문구로 가른다(시안 E-C3). */
  error?: unknown;
  /** 처음 받아 오는 중(시안 E-C1). 5초가 넘으면 "오래 걸리고 있어요"와 다시 불러오기를 더한다. */
  isLoading?: boolean;
  onRetry?: () => void;
};

const SLOW_MS = 5000;

/** 시안 E-C1: 첫 칸 자리 높이를 지킨 뼈대. 5초가 넘으면 안내 한 줄과 다시 불러오기. */
const ReceivedLoading = ({ onRetry }: { onRetry?: () => void }) => {
  const [slow, setSlow] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    // 150ms 안에 끝나면 뼈대를 그리지 않는다(깜빡임 방지).
    const quick = window.setTimeout(() => setShown(true), 150);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(quick);
    };
  }, []);
  if (!shown) return null;
  return (
    <section
      aria-label="받은 것"
      aria-busy="true"
      data-testid="received-loading"
      className="gap-content-gap flex flex-col"
    >
      <Skeleton.Block className="aspect-odok-recv shell:w-full w-[62%]" />
      {slow && (
        <p
          role="status"
          data-testid="received-slow"
          className="font-body2-normal text-gray-9 gap-content-gap flex flex-wrap items-center"
        >
          오래 걸리고 있어요 · 받은 칸부터 먼저 보여 드려요
          {onRetry && (
            <Button
              variant="secondary"
              size="compact"
              onClick={onRetry}
            >
              다시 불러오기
            </Button>
          )}
        </p>
      )}
    </section>
  );
};

/** 긴 글 카드 본문: 3줄에서 말줄임하고 "더 보기"로 펼친다(시안 E-C5). */
const ReceivedText = ({ text }: { text: string }) => {
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(text.length > 60);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const node = ref.current;
    // 줄 수를 잴 수 있을 때만 실제 잘림으로 판단하고, 못 재면(길이 추정) 글자 수로 둔다.
    if (node && !open && node.clientHeight > 0)
      setClipped(node.scrollHeight > node.clientHeight + 1);
  }, [text, open]);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-12">
      <p
        ref={ref}
        className={`font-body1-heading text-text-main break-words ${open ? '' : 'line-clamp-3'}`}
      >
        {text}
      </p>
      {(clipped || open) && (
        <Button
          variant="unstyled"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="font-label-heading text-orange-11 min-h-touch-min relative z-20 inline-flex items-center"
        >
          {open ? '접기' : '더 보기'}
        </Button>
      )}
    </div>
  );
};

const CHIP_LABEL: Record<string, string> = {
  TEACHER_MESSAGE: '한마디',
  TEACHING_NOTE: '수업노트',
  QNA_ANSWER: '답변',
  HOMEWORK: '숙제',
};

/** 핀 알약(시안 `.pn`) 자리의 글자: 핀 카드는 "핀 N", 나머지는 종류 칩(E-TDY-7). */
const chipLabel = (item: TodayReceivedItem) =>
  item.kind.startsWith('PIN')
    ? `핀 ${item.pinCount ?? 1}`
    : (CHIP_LABEL[item.kind] ?? '받은 것');

/**
 * 선생님이 보낸 것(수치표 D-04·D-05). 가로 흐름 카드 칸이 최소 220px 이고 넘치면 가로로 밀어 넘긴다.
 * 카드는 1:1.05 비율, 모서리 16px. 서버 응답에 사진이 없어 글 카드(`data-photo="none"`, 시안에 없는 E-TDY-4)로 그리고,
 * 시안 `.rc` 처럼 왼쪽 아래에 종류 칩(핀 알약 자리, E-TDY-7), 오른쪽 아래에 보낸 이 아바타와 이름을 둔다. 0건이면 자리가 없다.
 */
export const ReceivedList = ({
  items,
  isError,
  error,
  isLoading,
  onRetry,
}: ReceivedListProps) => {
  const [tinyIds, setTinyIds] = useState<ReadonlySet<TodayReceivedItem['id']>>(
    () => new Set()
  );
  if (isLoading) return <ReceivedLoading onRetry={onRetry} />;
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (isError && status === 403) {
    return (
      <EmptyState
        role="status"
        title="58일 프로그램 학생 화면이에요"
        description="레벨 테스트를 받고 선생님 판단 뒤 시작해요"
        action={
          <Link
            href="/level"
            className="font-label-heading text-orange-11 min-h-touch-min inline-flex items-center"
          >
            레벨 테스트 받기 · 15분
          </Link>
        }
      />
    );
  }
  if (isError && status === 404) {
    return (
      <EmptyState
        role="status"
        title="찾을 수 없어요"
        description="주소가 바뀌었거나 없어진 페이지예요"
        action={
          <Link
            href={PRIVATE.DASHBOARD.STUDENT}
            className="font-label-heading text-orange-11 min-h-touch-min inline-flex items-center"
          >
            내 학습으로
          </Link>
        }
      />
    );
  }
  if (isError) {
    return (
      <EmptyState
        role="alert"
        title="받은 것을 불러오지 못했어요"
        description="오늘 할 일과 회고는 그대로 쓸 수 있어요"
        action={
          onRetry && (
            <Button
              variant="secondary"
              size="compact"
              onClick={onRetry}
            >
              다시
            </Button>
          )
        }
      />
    );
  }
  if (items.length === 0) return null;

  return (
    <section
      id="received"
      aria-label="받은 것"
      className="gap-block-gap flex flex-col"
    >
      <div className="gap-content-gap flex items-baseline">
        <SectionTitle>받은 것</SectionTitle>
        <small className="font-label-normal text-gray-9">{items.length}</small>
        <Link
          href={PRIVATE.DASHBOARD.UNIT_NOTES}
          className="font-label-heading text-text-main min-h-touch-min ml-auto inline-flex items-center gap-1"
        >
          전체 보기
          <ChevronRight
            size={16}
            aria-hidden="true"
          />
        </Link>
      </div>
      {/* 가로 목록은 overflow 가 있어 카드가 3px 떠오르면 위가 잘린다. 윗줄에 같은 만큼 자리를 둔다. */}
      <ul className="gap-odok-recv-gap shell:auto-cols-[minmax(var(--spacing-odok-recv-card),1fr)] grid snap-x snap-mandatory auto-cols-[62%] grid-flow-col overflow-x-auto pt-1 pb-1.5">
        {items.map((item) => {
          // M35: 단원 번호가 빠진 받은 노트 카드는 눌러도 반응이 없었다. 내 노트 목록으로라도 보낸다.
          const href =
            hrefOfTodayLink(item.link) ??
            (item.link.type === 'NOTE_VIEW'
              ? PRIVATE.DASHBOARD.UNIT_NOTES
              : null);
          const photo = tinyIds.has(item.id) ? null : (item.photo ?? null);
          return (
            <li
              key={item.id}
              data-testid="received-card"
              data-photo={photo ? 'yes' : 'none'}
              className={`card-lift aspect-odok-recv rounded-section border-line-line1 shadow-odok-card relative snap-start overflow-hidden border ${photo ? 'bg-gray-1' : 'bg-orange-1 border-orange-3 p-card-pad gap-content-gap flex flex-col'}`}
            >
              {href && (
                <Link
                  href={href}
                  aria-label={`${item.title} 열기`}
                  className="rounded-section absolute inset-0 z-10"
                />
              )}
              {photo ? (
                <OdokImage
                  hideIfTiny
                  onTiny={() =>
                    setTinyIds((prev) => new Set(prev).add(item.id))
                  }
                  src={photo.url}
                  alt={photo.alt}
                  className="size-full object-cover object-top"
                />
              ) : (
                <ReceivedText text={item.excerpt ?? item.title} />
              )}
              {photo && (
                <span className="font-body2-heading text-text-main absolute inset-x-0 top-0 line-clamp-2 bg-gradient-to-b from-white to-transparent px-3 py-2.5 break-words">
                  {item.title}
                </span>
              )}
              <span className="inset-x-card-pad bottom-card-pad absolute flex items-center justify-between">
                <span className="rounded-pill border-orange-9 text-orange-11 font-label-heading gap-inline-gap-xs inline-flex h-8 shrink-0 items-center border-precision bg-white px-3 whitespace-nowrap">
                  {item.kind.startsWith('PIN') && (
                    <PinIcon size={15} />
                  )}
                  {chipLabel(item)}
                </span>
                {item.from && (
                  <span className="rounded-pill font-label-heading text-text-main gap-inline-gap flex min-w-0 items-center bg-white/90 py-0.5 pr-2.5 pl-0.5 whitespace-nowrap">
                    <OdokImage
                      src={
                        item.from.avatarUrl ?? ODOK_ASSETS.icon.profileTeacher
                      }
                      alt=""
                      data-testid="received-card-avatar"
                      className="size-8 rounded-full object-cover"
                    />
                    {item.from.name}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
