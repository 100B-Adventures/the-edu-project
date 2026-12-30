import { cn } from '@/shared/lib';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';

const noticeText = (isLoggedIn: boolean) => {
  // 플래그가 꺼진 흐름에는 저장 동의 창도 풀이노트도 없다.
  const mvph = isMvpHSliceEnabled();
  if (!isLoggedIn) {
    return mvph
      ? '로그인하고 저장에 동의해 제출하면 이 손풀이가 이 문제를 푼 사람들에게 내 이름과 함께 보여요.'
      : '로그인하고 제출하면 이 손풀이가 이 문제를 푼 사람들에게 내 이름과 함께 보여요.';
  }
  return mvph
    ? '저장에 동의하면 이 손풀이는 이 문제를 푼 사람들에게 내 이름과 함께 보여요. 맞든 틀리든 올라가고, 풀이노트의 ‘예전 풀이’ 창에서 내릴 수 있어요.'
    : '이 손풀이는 이 문제를 푼 사람들에게 내 이름과 함께 보여요. 맞든 틀리든 올라가고, 결과 화면에서 내릴 수 있어요.';
};

/** 손풀이 공개 안내. 시안에 없는 추가(docs/build/off-prototype-additions.md). 풀이 화면의 두 배치가 같이 쓴다. */
export const SolveShareNotice = ({
  isLoggedIn,
  full,
  className,
}: {
  isLoggedIn: boolean;
  /** 전체 화면은 모든 폭에서, 그 밖에는 1024 이상에서 필기 칸 위에 둔다. */
  full?: boolean;
  className?: string;
}) => (
  <p
    data-testid="solve-share-notice"
    className={cn(
      'border-orange-3 bg-orange-1 text-text-main rounded-xl border px-4 py-3',
      // 필기 칸 아래에 두면 아래 도구 막대·화면 끝에 걸린다.
      full ? '-order-1' : 'shell:-order-1',
      className
    )}
  >
    {noticeText(isLoggedIn)}
  </p>
);
