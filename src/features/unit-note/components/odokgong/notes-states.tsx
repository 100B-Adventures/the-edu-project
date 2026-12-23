import { Button } from '@/shared/components/ui/button';
import { RotateCw, Wifi } from 'lucide-react';

/** 내 노트 불러오는 중(시안 _shell.js SKEL · _shell.css .st-skel): 제목 줄 없이 가운데 뼈대와 "불러오는 중". */
export const NotesSkeleton = () => (
  <div
    className="max-shell:p-4 mx-auto grid w-full max-w-270 gap-4 px-10 py-8"
    aria-busy="true"
    aria-label="불러오는 중"
    data-testid="notes-skeleton"
  >
    <small className="text-gray-9 font-extrabold">불러오는 중</small>
    <span className="bg-gray-2 h-11 w-2/5 animate-pulse rounded-xl" />
    <span className="bg-gray-2 h-30 animate-pulse rounded-xl" />
    <div className="max-shell:grid-cols-1 grid grid-cols-3 gap-4">
      <span className="bg-gray-2 h-40 animate-pulse rounded-xl" />
      <span className="bg-gray-2 h-40 animate-pulse rounded-xl" />
      <span className="bg-gray-2 h-40 animate-pulse rounded-xl" />
    </div>
    <span className="bg-gray-2 h-18 animate-pulse rounded-xl" />
    <span className="bg-gray-2 h-18 animate-pulse rounded-xl" />
  </div>
);

/** 내 노트 불러오기 실패(시안 _shell.js errCard · _shell.css .st-box). */
export const NotesError = ({ onRetry }: { onRetry: () => void }) => (
  <div
    role="alert"
    data-testid="notes-error"
    className="border-line-line1 rounded-odok-empty max-shell:mx-4 max-shell:my-6 max-shell:px-6 max-shell:py-8 mx-auto my-16 flex w-auto max-w-130 flex-col items-center gap-3 self-stretch border bg-white px-8 py-10 text-center"
  >
    <Wifi
      size={40}
      aria-hidden="true"
      className="text-odok-bad"
    />
    <b className="text-text-main text-[1.375rem] font-extrabold tracking-[-0.01em]">
      불러오지 못했어요
    </b>
    <span className="text-gray-9 text-[0.9375rem] font-semibold">
      인터넷 연결을 확인하고 다시 불러와 주세요
    </span>
    <Button
      type="button"
      onClick={onRetry}
    >
      <RotateCw
        size={18}
        aria-hidden="true"
      />
      다시 불러오기
    </Button>
  </div>
);
