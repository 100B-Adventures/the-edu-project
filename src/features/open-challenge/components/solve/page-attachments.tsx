'use client';

import { useCallback, useState } from 'react';

import { Button, showBottomToast } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { X } from 'lucide-react';

export type PageAttachment = {
  id: string;
  title: string;
  kind: 'video' | 'image';
  thumb: string;
  href?: string;
};

/**
 * 참고자료 창의 "페이지에 붙이기"(시안 solve.html stickToPage): 고른 자료를 풀이 페이지 위에 붙여 두고 보면서 푼다.
 * 풀이 기록에는 들어가지 않는 보기용이다. 같은 자료는 한 번만 붙는다.
 */
export const usePageAttachments = () => {
  const [items, setItems] = useState<PageAttachment[]>([]);
  const attach = useCallback((item: PageAttachment) => {
    setItems((list) =>
      list.some((entry) => entry.id === item.id) ? list : [...list, item]
    );
    showBottomToast('페이지에 붙였어요');
  }, []);
  const detach = useCallback(
    (id: string) => setItems((list) => list.filter((entry) => entry.id !== id)),
    []
  );
  return { items, attach, detach };
};

// 시안 solve.html .att / stickToPage: 붙인 자료는 풀이 칸(#pad) 안쪽에 겹쳐 놓인다. 칸마다 자리를 조금씩 달리해 서로 덮지 않게 한다.
// 칸 폭이 좁아도(1024·1280 에서 참고자료 창이 칸을 가린다) 카드가 칸 밖으로 나가지 않게 폭은 칸의 60% 까지, 왼쪽 자리는 40% 이하로만 둔다.
const SLOTS = [
  'top-20 left-1/3',
  'top-32 left-1/4',
  'top-44 left-1/6',
  'top-56 left-1/12',
];

/** 부모(풀이 칸)가 relative 여야 한다. 칸 전체를 덮는 층이라 자료 밖은 손글씨 입력을 막지 않는다. */
export const PageAttachmentList = ({
  items,
  onDetach,
}: {
  items: PageAttachment[];
  onDetach: (id: string) => void;
}) => {
  if (items.length === 0) return null;
  return (
    <ul
      data-testid="page-attachments"
      aria-label="페이지에 붙인 자료"
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
    >
      {items.map((item, index) => (
        <li
          key={item.id}
          data-testid="page-attachment"
          className={cn(
            'border-line-line1 rounded-card pointer-events-auto absolute flex w-3/5 max-w-48 items-center gap-1 border-4 border-white bg-white shadow-md',
            SLOTS[index % SLOTS.length]
          )}
        >
          {item.thumb ? (
            // 외부 영상 썸네일·사진 주소라 next/image 최적화 대상이 아니다
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.thumb}
              alt={`페이지에 붙인 ${item.title}`}
              className="rounded-control-compact max-h-40 min-w-0 flex-1 object-contain"
            />
          ) : (
            <span className="font-body2-heading min-w-0 flex-1 truncate">
              {item.href ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </span>
          )}
          <Button
            variant="unstyled"
            type="button"
            aria-label={`${item.title} 붙인 것 떼기`}
            onClick={() => onDetach(item.id)}
            className="text-gray-9 min-h-touch-min min-w-touch-min flex items-center justify-center"
          >
            <X size={18} />
          </Button>
        </li>
      ))}
    </ul>
  );
};
