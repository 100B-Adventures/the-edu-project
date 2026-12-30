import { cn } from '@/shared/lib';

/**
 * 풀이·백지의 1023 이하 시트 자리.
 * 제출 전에 펼친 창만 도구 막대까지 덮는다(시안 _notekit.css .win.fw-sheet).
 * 접은 창은 제목줄이 제출 단추를 가리지 않게, 전체 화면에서는 떠 있는 막대가 창 아래를 가리지 않게 막대 위에 앉는다.
 * 제출 뒤(풀이노트)는 늘 막대 위다(시안 solve.html:903).
 */
export const sheetClass = ({
  panelId,
  coverBar,
  full,
  collapsed,
  enlarged,
}: {
  panelId: string;
  coverBar: boolean;
  full: boolean;
  collapsed: boolean;
  enlarged: boolean;
}) => {
  const base =
    'max-shell:left-0! max-shell:rounded-b-none! max-shell:rounded-t-[1.25rem]! max-shell:border-x-0! max-shell:bg-white!';
  if (coverBar && !full && !collapsed)
    return cn(
      base,
      'max-shell:right-0! max-shell:bottom-0! max-shell:z-(--z-layer-sheet)! max-shell:border-b-0!',
      // 오른쪽 도구 줄은 시트 위에 남는다(시안 solve.html .rrail 층 33 > .win 20). 창 안 단추가 줄에 안 가리게 줄 폭만큼 비킨다.
      'max-shell:group-data-[rail=open]/shell:pr-18! max-shell:group-data-[rail=fold]/shell:pr-10!',
      // AI 코치 칸의 제 높이(h-112)가 시트보다 커 입력 줄이 화면 밖으로 밀렸다. 시트 안에서는 시트 높이를 채운다.
      '[&_.ai-coach-panel]:max-shell:h-full [&_.ai-coach-panel]:max-shell:max-h-full [&_.ai-coach-panel]:max-shell:min-h-0',
      // 시안 clean-frame 의 개념노트 창만 좌우 8px 을 남긴다(solve.html:498 #w-note)
      panelId === 'concept-note' && 'max-shell:left-2! max-shell:right-2!',
      enlarged
        ? 'max-shell:h-[86dvh]'
        : panelId === 'ai-ask'
          ? // 낮은 화면(667·키보드가 올라온 500)에서 56dvh 는 입력 줄이 밀리고 대화가 몇 줄 안 남는다. 844 에서는 56dvh 그대로다.
            'max-shell:h-[min(max(56dvh,28rem),calc(100dvh-6rem))]'
          : 'max-shell:h-[56dvh]'
    );
  return cn(
    base,
    'max-shell:right-18!',
    // 전체 화면의 막대는 바닥에서 1rem 떠 있다
    full
      ? 'bottom-[calc(var(--edit-bar-h,0px)+env(safe-area-inset-bottom)+1.5rem)]'
      : 'bottom-[calc(var(--edit-bar-h,0px)+env(safe-area-inset-bottom)+0.5rem)]',
    enlarged
      ? 'max-h-[calc(86dvh-var(--edit-bar-h,0px))]'
      : panelId === 'explanation'
        ? cn('max-h-[38vh]', !collapsed && 'max-shell:min-h-[29dvh]')
        : panelId === 'ai-ask'
          ? // 대화 창은 첫 답이 읽혀야 한다: 시안 .win 높이 70vh 를 쓰되 막대 위 자리를 넘지 않는다.
            'max-h-[min(70dvh,calc(100dvh-var(--edit-bar-h,0px)-6rem))]'
          : 'max-h-[calc(60dvh-var(--edit-bar-h,0px))]'
  );
};
