import Link from 'next/link';

import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { Inbox } from 'lucide-react';

/**
 * 시안 note-view.html empty(`_shell.js` .st-box): 없는 노트 주소는 오류가 아니라
 * 보관함 아이콘 · 굵은 제목 · 진한 '내 노트' 단추가 가운데 카드에 놓인다(A133).
 */
export const NoteNotFound = () => (
  <section
    role="status"
    data-testid="note-not-found"
    className={cn(
      'border-line-line1 bg-gray-1 mx-auto my-6 flex max-w-130 flex-col items-center gap-3 rounded-2xl border px-6 py-8 text-center',
      'shell:my-16 shell:px-8 shell:py-10'
    )}
  >
    <span className="text-gray-9">
      <Inbox
        size={40}
        aria-hidden="true"
      />
    </span>
    <b className="text-text-main text-[1.375rem] font-extrabold tracking-[-0.01em]">
      노트를 찾을 수 없어요
    </b>
    <div className="mt-2 flex flex-wrap justify-center gap-2">
      <Link
        href={PRIVATE.DASHBOARD.UNIT_NOTES}
        className="bg-orange-9 rounded-control font-label-heading min-h-touch-min inline-flex items-center justify-center px-5 text-white"
      >
        내 노트
      </Link>
    </div>
  </section>
);
