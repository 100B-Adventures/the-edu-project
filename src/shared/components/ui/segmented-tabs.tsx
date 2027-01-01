'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import { cn } from '@/shared/lib';

export type SegmentedTabItem = {
  id: string;
  label: string;
  badge?: number;
  /** 글자 앞 아이콘(교무실 탭: 시안 t-room 의 탭 아이콘). */
  icon?: ReactNode;
  /** 있으면 상태가 아니라 주소로 가르는 링크 탭(교무실 탭). */
  href?: string;
};

type SegmentedTabsProps = {
  items: SegmentedTabItem[];
  value: string;
  onChange?: (id: string) => void;
  ariaLabel: string;
  /** segment = 한 띠 안 선택 칸(오늘·이번 주·연간), split = 칸마다 테두리가 있는 나눈 버튼(자주 볼 메모·명언). */
  variant?: 'pill' | 'underline' | 'segment' | 'split';
  className?: string;
};

const BASE =
  'min-h-touch-min min-w-touch-min font-body2-heading inline-flex shrink-0 items-center justify-center gap-inline-gap-xs whitespace-nowrap px-button-chip-x transition-colors duration-100';

const tabClass = (
  variant: 'pill' | 'underline' | 'segment' | 'split',
  active: boolean
) =>
  variant === 'split'
    ? cn(
        BASE,
        // 시안 today.html .focus-tabs button: 높이 38px, 칸마다 1px 테두리, 켜진 칸은 검정 바탕. 누르는 영역은 44px.
        "rounded-row border-gray-3 relative h-9.5 min-h-0 flex-1 border after:absolute after:inset-x-0 after:-inset-y-0.75 after:content-['']",
        active
          ? 'border-odok-key bg-odok-key text-odok-ink'
          : 'text-text-main hover:bg-gray-1 bg-white'
      )
    : variant === 'segment'
      ? cn(
          BASE,
          // 시안 today.html:159 보이는 높이 38px, 누르는 영역은 위아래 3px 씩 넓혀 44px.
          "relative h-9.5 min-h-0 rounded-row px-5 after:absolute after:inset-x-0 after:-inset-y-0.75 after:content-['']",
          active ? 'bg-odok-key text-odok-ink' : 'text-gray-9 hover:bg-gray-2'
        )
      : variant === 'pill'
        ? cn(
            BASE,
            'rounded-pill',
            active ? 'bg-odok-key text-odok-ink' : 'text-gray-9 hover:bg-gray-1'
          )
        : cn(
            BASE,
            'border-b-2',
            active
              ? 'border-gray-12 text-text-main'
              : 'text-gray-9 border-transparent'
          );

/** 탭 묶음. `href` 가 있는 항목은 링크, 없으면 `onChange` 로 값을 바꾼다. */
export const SegmentedTabs = ({
  items,
  value,
  onChange,
  ariaLabel,
  variant = 'pill',
  className,
}: SegmentedTabsProps) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className={cn(
      'gap-inline-gap flex overflow-x-auto',
      // 시안 .rng: 바탕 --bg(gray-1)에 1px 테두리, 안쪽 4px, 모서리 12px. 폰에서는 한 줄 전체 폭.
      variant === 'segment' &&
        'rounded-card border-gray-3 bg-gray-1 max-shell:w-full max-shell:[&>*]:flex-1 border p-1',
      variant === 'split' && 'min-w-0 flex-1',
      className
    )}
  >
    {items.map((tab) => {
      const active = tab.id === value;
      const content = (
        <>
          {tab.icon}
          {tab.label}
          {tab.badge ? (
            <span className="font-caption-heading numeric-tabular">
              {tab.badge}
            </span>
          ) : null}
        </>
      );
      if (tab.href) {
        return (
          <Link
            key={tab.id}
            role="tab"
            aria-selected={active}
            href={tab.href}
            className={tabClass(variant, active)}
          >
            {content}
          </Link>
        );
      }
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange?.(tab.id)}
          className={tabClass(variant, active)}
        >
          {content}
        </button>
      );
    })}
  </div>
);
