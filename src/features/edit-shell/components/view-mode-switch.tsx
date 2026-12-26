'use client';

import type { ReactNode } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';

export type EditViewMode = 'paper' | 'problem' | 'split' | 'solution';

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width={20}
    height={20}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {children}
  </svg>
);

/** 시안 solve.html:521 보기 전환 네 칸: 아이콘 + 설명 글(title·aria-label). */
const ITEMS: Array<{ id: EditViewMode; label: string; icon: ReactNode }> = [
  {
    id: 'paper',
    label: '시험지형',
    icon: (
      <Svg>
        <rect
          x="5"
          y="3"
          width="14"
          height="18"
          rx="2"
        />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </Svg>
    ),
  },
  {
    id: 'problem',
    label: '문제 크게',
    icon: (
      <Svg>
        <rect
          x="3"
          y="4"
          width="12"
          height="16"
          rx="2"
        />
        <rect
          x="17"
          y="4"
          width="4"
          height="16"
          rx="1.5"
        />
      </Svg>
    ),
  },
  {
    id: 'split',
    label: '반반',
    icon: (
      <Svg>
        <rect
          x="3"
          y="4"
          width="8"
          height="16"
          rx="2"
        />
        <rect
          x="13"
          y="4"
          width="8"
          height="16"
          rx="2"
        />
      </Svg>
    ),
  },
  {
    id: 'solution',
    label: '풀이 크게',
    icon: (
      <Svg>
        <rect
          x="3"
          y="4"
          width="4"
          height="16"
          rx="1.5"
        />
        <rect
          x="9"
          y="4"
          width="12"
          height="16"
          rx="2"
        />
      </Svg>
    ),
  },
];

export const ViewModeSwitch = ({
  value,
  onChange,
}: {
  value: EditViewMode;
  onChange: (mode: EditViewMode) => void;
}) => {
  const router = useRouter();

  const change = (mode: EditViewMode) => {
    onChange(mode);
    // 기존 풀이 화면들의 next/navigation mock 계약을 불필요하게 넓히지 않는다.
    // 현재 주소는 브라우저에서 읽고 실제 이동만 Next router에 맡긴다.
    const next = new URLSearchParams(window.location.search);
    next.set('view', mode);
    router.replace(`${window.location.pathname}?${next.toString()}`, {
      scroll: false,
    });
  };

  return (
    <>
      {/* 시안 .modes 누름 영역 이름. 화면 읽기 프로그램과 대조 도구가 이름으로 찾는다. */}
      <span className="sr-only">보기 전환</span>
      <div
        role="tablist"
        aria-label="보기 전환"
        className="bg-gray-white border-line-line1 rounded-control-compact flex w-fit border p-0.5"
      >
        {ITEMS.map((item) => (
          <span
            key={item.id}
            className="relative flex"
          >
            <Button
              variant="unstyled"
              type="button"
              role="tab"
              aria-selected={value === item.id}
              aria-label={item.label}
              title={item.label}
              onClick={() => change(item.id)}
              className={cn(
                'rounded-control-compact min-h-touch-min min-w-touch-min relative flex items-center justify-center',
                value === item.id
                  ? 'text-orange-9 ring-orange-9 bg-white ring-[1.5px]'
                  : 'text-gray-9'
              )}
            >
              {item.icon}
            </Button>
            {value === item.id && (
              <span
                aria-hidden
                data-testid="view-mode-tip"
                className="bg-orange-10 font-caption-heading pointer-events-none absolute top-full left-1/2 z-30 mt-1 -translate-x-1/2 rounded-md px-2 py-0.5 whitespace-nowrap text-white"
              >
                {item.label}
              </span>
            )}
          </span>
        ))}
      </div>
    </>
  );
};
