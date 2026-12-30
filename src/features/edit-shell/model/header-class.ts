import { cn } from '@/shared/lib';

/** 풀이 틀 머리 줄의 배치 class. 좁은 폭 · 1024 이상 · 전체 화면 세 상태를 한곳에서 정한다. */
export const headerClass = ({
  focus,
  full,
  solveScreen,
  twoRowFull,
}: {
  focus: boolean;
  full: boolean;
  solveScreen: boolean;
  /** 1024~1279 전체 화면에서 머리를 두 줄로 두는 화면(백지). */
  twoRowFull: boolean;
}) =>
  cn(
    'gap-content-gap',
    focus && !full && 'hidden hidden!',
    full &&
      'border-line-line1 shadow-odok-2 shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-2rem)] shell:-translate-x-1/2 fixed top-3 right-2 left-2 z-(--z-layer-dialog) max-w-[calc(100%-1rem)] rounded-2xl border bg-white/95 px-3 py-1.5 backdrop-blur-sm',
    solveScreen
      ? cn(
          full
            ? cn(
                'shell:w-max flex flex-wrap items-center',
                !twoRowFull && 'shell:flex-nowrap'
              )
            : 'max-shell:flex max-shell:flex-wrap max-shell:items-center shell:flex shell:flex-nowrap shell:items-center shell:h-18 shell:border-b shell:border-line-line1 shell:-mx-4 shell:-mt-4 shell:px-6 shell:max-odok-wide:gap-2 shell:max-odok-wide:px-3 shell:max-odok-wide:has-[[data-testid=blank-register-badge]]:gap-1 shell:max-odok-wide:has-[[data-testid=blank-register-badge]]:px-2'
        )
      : full
        ? 'flex flex-nowrap items-center'
        : 'flex flex-wrap items-center',
    // 좁은 폭 전체 화면: 배치·집중·더보기·부제는 숨기고 제목·포인트 줄 아래에 시간·끄기가 접혀 온다(시안 solve.html 390 전체 화면). 나머지는 전체 화면을 끄면 나온다.
    full &&
      'max-shell:[&_[data-testid=solve-fullscreen]]:hidden max-shell:[&_[data-testid=solve-layout-toggle]]:hidden max-shell:[&_[data-testid=solve-focus]]:hidden max-shell:[&_[data-testid=solve-more-actions]]:hidden max-shell:[&_[data-testid=note-write-points]]:hidden max-shell:[&_[data-testid=note-write-subtitle]]:hidden max-shell:[&_[data-testid=solve-timer]]:order-4! max-shell:[&_[data-testid=solve-timer]]:ml-auto'
  );
