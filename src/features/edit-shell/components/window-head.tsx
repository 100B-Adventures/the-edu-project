'use client';

import type {
  ComponentProps,
  ReactNode,
  PointerEvent as ReactPointerEvent,
} from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import {
  Download,
  ExternalLink,
  Fullscreen,
  Maximize2,
  Minimize2,
  Minus,
  PanelRight,
  PanelTop,
  X,
} from 'lucide-react';

import { REFERENCE_STICK_EVENT } from '../model/head-actions';
import { beginSheetDragClose } from '../model/sheet-drag-close';

/**
 * 시안 v3.1.13 창 머리는 크게 · 접기 · 닫기 셋만 보인다(_notekit.css `[data-a=dk]{display:none}`, 붙이기·떼기는 머리 끌기).
 * 화면에 안 보이는 단추는 지우지 않고 글쇠로 옮겨 갔을 때만 보인다(글쇠·화면 낭독기 사용자의 같은 기능).
 */
const QuietSlot = ({
  quiet,
  children,
}: {
  quiet: boolean;
  children: ReactNode;
}) => (
  <span className={quiet ? 'sr-only focus-within:not-sr-only' : 'contents'}>
    {children}
  </span>
);

type HeadProps = {
  label: string;
  panelId: string;
  solveScreen: boolean;
  enlarged: boolean;
  collapsed: boolean;
  noEnlarge?: boolean;
  onEnlarge: () => void;
  onCollapse: () => void;
  onClose: () => void;
};

const BigButton = ({
  label,
  solveScreen,
  enlarged,
  onEnlarge,
}: Pick<HeadProps, 'label' | 'solveScreen' | 'enlarged' | 'onEnlarge'>) => (
  <Button
    variant="ghost"
    size="icon"
    aria-label={`${label} 크게`}
    aria-pressed={enlarged}
    title="크게"
    // 시안 ≤1023 시트는 접기 · 닫기만 남긴다
    className={cn(solveScreen && 'max-shell:hidden')}
    onClick={onEnlarge}
  >
    {/* 시안 solve.html `[data-a=big]` 그림은 위 줄이 있는 창 모양 */}
    {solveScreen ? (
      <PanelTop
        size={18}
        aria-hidden
      />
    ) : (
      <Maximize2
        size={18}
        aria-hidden
      />
    )}
  </Button>
);

const CollapseAndClose = ({
  label,
  panelId,
  collapsed,
  closeTitle,
  onCollapse,
  onClose,
  showCollapse = true,
}: Pick<
  HeadProps,
  'label' | 'panelId' | 'collapsed' | 'onCollapse' | 'onClose'
> & { closeTitle: string; showCollapse?: boolean }) => (
  <>
    {showCollapse && (
      <Button
        variant="ghost"
        size="icon"
        className="min-h-touch-min min-w-touch-min"
        aria-label={`${label} 접기`}
        aria-pressed={collapsed}
        title="접기"
        onClick={onCollapse}
      >
        <Minus
          size={18}
          aria-hidden
        />
      </Button>
    )}
    <Button
      variant="ghost"
      size="icon"
      aria-label="닫기"
      title={closeTitle}
      data-testid={`edit-panel-close-${panelId}`}
      onClick={onClose}
    >
      <X
        size={18}
        aria-hidden
      />
    </Button>
  </>
);

/** 참고자료 창 머리에만 있는 '페이지에 붙이기'(시안 solve.html `#w-ref [data-a=stick]`). */
const StickButton = ({ panelId }: { panelId: string }) =>
  panelId === 'references' ? (
    <Button
      variant="ghost"
      size="icon"
      aria-label="고른 자료 페이지에 붙이기"
      title="페이지에 붙이기"
      onClick={() => window.dispatchEvent(new Event(REFERENCE_STICK_EVENT))}
    >
      <Download
        size={18}
        aria-hidden
      />
    </Button>
  ) : null;

/** 시안 `.wt .grip`: 풀이 창 머리를 끌 수 있다는 점 표시. */
const Grip = () => (
  <span
    aria-hidden
    className="text-gray-6 -mr-0.5 text-sm tracking-tighter select-none"
  >
    ⠿
  </span>
);

/** 시안 `.wt b` 14.5px 800. */
const SOLVE_TITLE = 'font-body2-heading';

/** 붙은 창 머리. 끌면 떨어진다(onDrag). 터치·펜도 끌 수 있게 1024 이상에서는 브라우저의 화면 이동을 끈다. */
const DockedHeadRow = ({
  title,
  onFloat,
  onDrag,
  ...props
}: HeadProps & {
  title: string;
  onFloat: () => void;
  onDrag: (event: ReactPointerEvent<HTMLElement>) => void;
}) => (
  <div
    data-testid={`docked-head-${props.panelId}`}
    onPointerDown={onDrag}
    className={cn(
      'gap-inline-gap mb-content-gap shell:cursor-move shell:touch-none flex items-center justify-end select-none',
      props.solveScreen
        ? // 시안 `.wt`: 높이 48, 아래 구분선, 시트 폭 끝까지
          'max-shell:-mx-card-pad max-shell:border-line-line2 max-shell:h-12 max-shell:shrink-0 max-shell:border-b max-shell:px-3'
        : 'max-shell:group-data-[rail=open]/shell:pr-18 max-shell:group-data-[rail=fold]/shell:pr-10'
    )}
  >
    {props.solveScreen && <Grip />}
    <p
      className={cn(
        'font-body1-heading text-text-main mr-auto min-w-0 truncate',
        props.solveScreen && SOLVE_TITLE
      )}
    >
      {title}
    </p>
    <StickButton panelId={props.panelId} />
    <QuietSlot quiet={props.panelId !== 'references'}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${props.label} 창 떼기`}
        title="창으로 떼기"
        // 시안 3.1.10 clean-frames: 1024 이상 창 머리에는 떼기·붙이기 단추가 있고 390 에는 없다.
        className={cn(
          (props.solveScreen || props.panelId === 'references') &&
            'max-shell:hidden'
        )}
        onClick={onFloat}
      >
        <ExternalLink
          size={18}
          aria-hidden
        />
      </Button>
    </QuietSlot>
    {!props.noEnlarge && <BigButton {...props} />}
    <CollapseAndClose
      {...props}
      closeTitle={`${props.label} 닫기`}
    />
  </div>
);

/** 풀이 화면의 1023 이하 시트는 손잡이와 머리를 아래로 끌어 닫는다. */
export const DockedWindowHead = (
  props: ComponentProps<typeof DockedHeadRow>
) =>
  props.solveScreen && props.panelId !== 'condition' ? (
    <div
      className="max-shell:-mt-1.5 max-shell:touch-none max-shell:pt-1.5"
      onPointerDown={(event) => beginSheetDragClose(event, props.onClose)}
    >
      <span
        aria-hidden
        data-testid={`sheet-handle-${props.panelId}`}
        className="shell:hidden bg-gray-5 mx-auto mb-1 block h-1.25 w-10 rounded-full"
      />
      <DockedHeadRow {...props} />
    </div>
  ) : (
    <DockedHeadRow {...props} />
  );

/**
 * 떠 있는 창 머리. 전체 화면(PRD AC-77b)은 '크게'를 누른 뒤에 나타난다.
 * 조건해석 시트(sheetOnly)는 닫기만 갖는다.
 */
export const FloatingWindowHead = ({
  title,
  sheetOnly,
  fullscreen,
  front,
  onDock,
  onFullscreen,
  onDrag,
  ...props
}: HeadProps & {
  title: string;
  sheetOnly: boolean;
  fullscreen: boolean;
  /** 겹침 순서 맨 앞 창(시안 .fw-front 머리의 주황 밑줄). */
  front: boolean;
  onDock: () => void;
  onFullscreen: () => void;
  onDrag?: (event: ReactPointerEvent<HTMLElement>) => void;
}) => (
  <div
    data-testid={`floating-head-${props.panelId}`}
    onPointerDown={onDrag}
    className={cn(
      'gap-inline-gap mb-content-gap max-shell:gap-0.5 max-shell:[&_button]:size-8! max-shell:[&_button]:min-h-0! max-shell:[&_button]:min-w-0! flex touch-none items-center justify-end',
      !fullscreen && 'shell:cursor-move',
      props.solveScreen &&
        !sheetOnly &&
        cn(
          '-mx-card-pad -mt-card-pad h-12 px-3',
          // 시안 _notekit.css:12-13: 맨 앞 창은 주황 밑줄, 뒤 창은 옅은 바탕
          front
            ? 'border-orange-9 border-b-2'
            : 'border-line-line2 bg-gray-1 border-b'
        )
    )}
  >
    {props.solveScreen && !sheetOnly && <Grip />}
    <p
      className={cn(
        'font-body1-heading text-text-main mr-auto whitespace-nowrap select-none',
        props.solveScreen && cn(SOLVE_TITLE, 'min-w-0 truncate'),
        // 조건해석 시트는 본문이 제목을 이미 갖고 있다
        sheetOnly && 'sr-only'
      )}
    >
      {title}
    </p>
    {sheetOnly && <span className="mr-auto" />}
    {!sheetOnly && (
      <>
        <StickButton panelId={props.panelId} />
        <QuietSlot quiet={props.panelId !== 'references'}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${props.label} 오른쪽에 붙이기`}
            title="오른쪽에 붙이기"
            className={cn(props.panelId === 'references' && 'max-shell:hidden')}
            onClick={onDock}
          >
            <PanelRight
              size={18}
              aria-hidden
            />
          </Button>
        </QuietSlot>
        {!props.noEnlarge && <BigButton {...props} />}
        <QuietSlot quiet={!props.enlarged && !fullscreen}>
          <Button
            variant="ghost"
            size="icon"
            title={fullscreen ? '전체 화면 닫기' : '전체 화면'}
            aria-label={
              fullscreen
                ? `${props.label} 전체 화면 닫기`
                : `${props.label} 전체 화면`
            }
            onClick={onFullscreen}
          >
            {fullscreen ? (
              <Minimize2
                size={18}
                aria-hidden
              />
            ) : (
              <Fullscreen
                size={18}
                aria-hidden
              />
            )}
          </Button>
        </QuietSlot>
      </>
    )}
    <CollapseAndClose
      {...props}
      showCollapse={!sheetOnly}
      closeTitle={`${props.label} 창 닫기`}
    />
  </div>
);
