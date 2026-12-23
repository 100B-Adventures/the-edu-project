'use client';

import type { ReactNode, PointerEvent as ReactPointerEvent } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import {
  ExternalLink,
  Fullscreen,
  Maximize2,
  Minimize2,
  Minus,
  PanelRight,
  X,
} from 'lucide-react';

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
    <Maximize2
      size={18}
      aria-hidden
    />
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

/** 붙은 창 머리. 끌면 떨어진다(onDrag). 터치·펜도 끌 수 있게 1024 이상에서는 브라우저의 화면 이동을 끈다. */
export const DockedWindowHead = ({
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
    className="gap-inline-gap mb-content-gap max-shell:group-data-[rail=open]/shell:pr-18 max-shell:group-data-[rail=fold]/shell:pr-10 shell:cursor-move shell:touch-none flex items-center justify-end select-none"
  >
    <p className="font-body1-heading text-text-main mr-auto min-w-0 truncate">
      {title}
    </p>
    <QuietSlot quiet>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${props.label} 창 떼기`}
        title="창으로 떼기"
        className={cn(props.solveScreen && 'max-shell:hidden')}
        onClick={onFloat}
      >
        <ExternalLink
          size={18}
          aria-hidden
        />
      </Button>
    </QuietSlot>
    <BigButton {...props} />
    <CollapseAndClose
      {...props}
      closeTitle={`${props.label} 닫기`}
    />
  </div>
);

/**
 * 떠 있는 창 머리. 전체 화면(PRD AC-77b)은 '크게'를 누른 뒤에 나타난다.
 * 조건해석 시트(sheetOnly)는 닫기만 갖는다.
 */
export const FloatingWindowHead = ({
  title,
  sheetOnly,
  fullscreen,
  onDock,
  onFullscreen,
  onDrag,
  ...props
}: HeadProps & {
  title: string;
  sheetOnly: boolean;
  fullscreen: boolean;
  onDock: () => void;
  onFullscreen: () => void;
  onDrag?: (event: ReactPointerEvent<HTMLElement>) => void;
}) => (
  <div
    data-testid={`floating-head-${props.panelId}`}
    onPointerDown={onDrag}
    className={cn(
      'gap-inline-gap mb-content-gap max-shell:gap-0.5 max-shell:[&_button]:size-8! max-shell:[&_button]:min-h-0! max-shell:[&_button]:min-w-0! flex touch-none items-center justify-end',
      !fullscreen && 'shell:cursor-move'
    )}
  >
    <p
      className={cn(
        'font-body1-heading text-text-main mr-auto whitespace-nowrap select-none',
        // 조건해석 시트는 본문이 제목을 이미 갖고 있다
        sheetOnly && 'sr-only'
      )}
    >
      {title}
    </p>
    {sheetOnly && <span className="mr-auto" />}
    {!sheetOnly && (
      <>
        <QuietSlot quiet>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${props.label} 오른쪽에 붙이기`}
            title="오른쪽에 붙이기"
            onClick={onDock}
          >
            <PanelRight
              size={18}
              aria-hidden
            />
          </Button>
        </QuietSlot>
        <BigButton {...props} />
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
