import { Skeleton } from './skeleton';

/** 화면 전체를 불러오는 중(시안 _shell.js 의 .st-skel): 머리 글 아래 여러 칸 뼈대. */
export const PageSkeleton = ({ testId }: { testId?: string }) => (
  <div
    className="grid gap-4"
    aria-busy="true"
    aria-label="불러오는 중"
    role="status"
    data-testid={testId}
  >
    <small className="text-gray-9 text-sm font-extrabold">불러오는 중</small>
    <Skeleton.Block className="rounded-card h-11 w-2/5" />
    <Skeleton.Block className="rounded-card h-30" />
    <div className="shell:grid-cols-3 grid gap-4">
      <Skeleton.Block className="rounded-card h-40" />
      <Skeleton.Block className="rounded-card h-40" />
      <Skeleton.Block className="rounded-card h-40" />
    </div>
    <Skeleton.Block className="rounded-card h-18" />
    <Skeleton.Block className="rounded-card h-18" />
  </div>
);
