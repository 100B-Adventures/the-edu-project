'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Redo2, Undo2 } from 'lucide-react';

import { useFingerWrite } from '../model/use-finger-write';
import { PenOptionsPopover } from './pen-options-popover';
import { PhotoCaptureDialog } from './photo-capture-dialog';

/** 도구 막대가 바꾸는 필기 도구 상태. usePadControls 와 노트 필기 훅이 같은 모양으로 준다. */
export type EditToolControls = {
  tool: 'pen' | 'eraser' | 'highlighter';
  setTool: (tool: 'pen' | 'eraser') => void;
  color: string;
  setColor: (color: string) => void;
  size: number;
  setSize: (size: number) => void;
  canUndo: boolean;
  undo: () => void;
  canRedo: boolean;
  redo: () => void;
};

const toolButtonClass =
  'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center disabled:opacity-30 max-shell:size-9.5 max-shell:min-h-0 max-shell:min-w-0';

/** 도구 막대 단추 한 종류. 펜·지우개·되돌리기가 같은 크기·눌림 표시·꺼짐 모양을 이것 하나로 쓴다. */
/** 시안 note-view.html .tbar 의 아이콘 그림. */
const ToolIcon = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="size-5.5 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
  >
    <path d={d} />
  </svg>
);

const ToolButton = ({
  active,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'variant'> & {
  /** 켜진 도구 표시(밑줄). 되돌리기처럼 켜고 끄지 않는 단추는 생략한다. */
  active?: boolean;
}) => (
  <Button
    variant="unstyled"
    type="button"
    className={cn(
      toolButtonClass,
      active ? 'text-orange-9 shadow-tool-active' : 'text-gray-10',
      className
    )}
    {...props}
  />
);

/**
 * 공용 도구 막대(정본 docs/design/screen-definitions/_parts/edit-toolbar.md). 문제 풀이 · 노트 쓰기 · 노트 상세 · 풀이노트 · 백지가 이것 하나를 쓴다.
 * 펜 · 지우개 · 되돌리기 · 사진 올리기. 펜이 처음부터 골라져 있어 한 번 누르면 색 3·굵기 2 창이 열린다.
 * 화면마다 다른 것은 사진 버튼 글자(photoLabel)와 막대에 더 붙는 것(children)뿐이다.
 */
export const EditToolbar = ({
  controls,
  onPhoto,
  photoLabel,
  photoNarrowHidden,
  photoAriaLabel,
  photoToast = '종이 풀이 사진을 붙였어요',
  photoHint,
  photoIconOnly = false,
  photoDisabled = false,
  hidePhoto = false,
  notePenMenu = false,
  className,
  children,
}: {
  controls: EditToolControls;
  /** 찍은(고른) 사진이 들어온다. 이 막대는 토스트까지 낸다. */
  /** false 를 돌려주거나 거절되면 '붙였어요' 안내를 내지 않는다. */
  onPhoto: (file: File) => void | boolean | Promise<void | boolean>;
  /** "종이 풀이 사진 올리기" · "종이 노트 사진 올리기" */
  photoLabel: string;
  /** 좁은 폭에서 감추는 photoLabel 의 앞부분('종이 풀이 ' → '사진 올리기'). 접근성 이름은 전체 문구 그대로다. */
  photoNarrowHidden?: string;
  /** 보이는 글(photoLabel)과 다른 접근성 이름이 필요할 때(노트 쓰기: 보이는 글 '사진', 이름 '사진 붙이기'). */
  photoAriaLabel?: string;
  /** 사진이 붙은 뒤 이 막대가 내는 토스트. false 면 붙이는 쪽이 직접 낸다(사진 개체: "사진을 붙였어요"). */
  photoToast?: string | false;
  /** 사진 찍기 창의 안내 글(기본 "종이 풀이를 칸 안에") */
  photoHint?: string;
  /** 사진 버튼을 아이콘만: 'desktop' = 1024 이상(풀이노트 제출 뒤 막대, solve.html:527), 'always' = 모든 폭(노트 막대) */
  photoIconOnly?: 'desktop' | 'mobile' | 'always' | false;
  photoDisabled?: boolean;
  hidePhoto?: boolean;
  /** 펜 창을 노트 화면 모양으로(PenOptionsPopover noteStyle). */
  notePenMenu?: boolean;
  className?: string;
  children?: ReactNode;
}) => {
  const [penOpen, setPenOpen] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
  const pen = controls.tool === 'pen' || controls.tool === 'highlighter';
  const finger = useFingerWrite();
  const rootRef = useRef<HTMLDivElement>(null);
  // 펜 창은 바깥을 누르면 닫는다. 열린 채 두면 올라온 막대가 떠 있는 창의 입력 줄·안내 카드를 덮는다.
  useEffect(() => {
    if (!penOpen) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setPenOpen(false);
    };
    document.addEventListener('pointerdown', close, true);
    return () => document.removeEventListener('pointerdown', close, true);
  }, [penOpen]);
  return (
    <div
      ref={rootRef}
      role="toolbar"
      aria-label="펜 도구"
      data-testid="edit-tools"
      className={cn(
        'gap-inline-gap-xs relative flex min-w-0 items-center',
        className
      )}
    >
      <ToolButton
        active={pen}
        aria-label="펜(한 번 더 누르면 색·굵기)"
        title="펜 · 한 번 더 누르면 색·굵기"
        aria-pressed={pen}
        data-testid="edit-tool-pen"
        onClick={() => {
          // 시안 solve.html:716 — 이미 펜이면 창을 켜고 끈다. 지우개에서 돌아올 때는 펜만 고르고 창은 열지 않는다.
          if (pen) setPenOpen((open) => !open);
          else {
            controls.setTool('pen');
            setPenOpen(false);
          }
        }}
      >
        <ToolIcon d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" />
      </ToolButton>
      <ToolButton
        active={controls.tool === 'eraser'}
        aria-label="지우개"
        aria-pressed={controls.tool === 'eraser'}
        data-testid="edit-tool-eraser"
        onClick={() => {
          controls.setTool('eraser');
          setPenOpen(false);
        }}
      >
        <ToolIcon d="M8 20h12M5 15l9-9 5 5-8 8H8z" />
      </ToolButton>
      <ToolButton
        aria-label="되돌리기"
        data-testid="edit-tool-undo"
        disabled={!controls.canUndo}
        onClick={controls.undo}
      >
        <Undo2 size={20} />
      </ToolButton>
      <ToolButton
        aria-label="다시 하기"
        data-testid="edit-tool-redo"
        disabled={!controls.canRedo}
        onClick={controls.redo}
      >
        <Redo2 size={20} />
      </ToolButton>
      {penOpen && (
        <PenOptionsPopover
          color={controls.color}
          size={controls.size}
          onColor={(color) => {
            controls.setColor(color);
            controls.setTool('pen');
          }}
          onSize={controls.setSize}
          fingerWrite={finger.fingerWrite}
          onFingerWrite={finger.setFingerWrite}
          noteStyle={notePenMenu}
        />
      )}
      {!hidePhoto && (
        <>
          <span
            aria-hidden="true"
            data-testid="edit-toolbar-sep"
            className="bg-line-line1 h-6 w-px shrink-0"
          />
          <Button
            variant="unstyled"
            type="button"
            aria-label={photoAriaLabel ?? photoLabel}
            title={photoAriaLabel ?? photoLabel}
            data-testid="edit-photo-button"
            disabled={photoDisabled}
            onClick={() => setCamOpen(true)}
            className="border-line-line1 text-gray-10 rounded-control-compact min-h-touch-min gap-inline-gap-xs font-body2-heading max-shell:min-h-9.5 flex min-w-0 shrink items-center overflow-hidden border bg-white px-3 whitespace-nowrap"
          >
            <ToolIcon d="M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM8.5 13a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M8 6l1.5-2h5L16 6" />
            <span
              className={cn(
                'truncate',
                photoIconOnly === 'desktop' && 'shell:sr-only',
                photoIconOnly === 'mobile' && 'max-shell:sr-only',
                photoIconOnly === 'always' && 'sr-only'
              )}
            >
              {photoNarrowHidden ? (
                <>
                  <span className="max-odok-wide:hidden">
                    {photoNarrowHidden}
                  </span>
                  {photoLabel.slice(photoNarrowHidden.length)}
                </>
              ) : (
                photoLabel
              )}
            </span>
          </Button>
          <PhotoCaptureDialog
            open={camOpen}
            hint={photoHint ?? '종이 풀이를 칸 안에'}
            onClose={() => setCamOpen(false)}
            onPhoto={(file) => {
              // 붙이기가 끝난 뒤(false 가 아닐 때)에만 안내한다. 실패하면 부른 쪽이 따로 알린다.
              void Promise.resolve(onPhoto(file)).then((ok) => {
                if (ok !== false && photoToast) showBottomToast(photoToast);
              });
            }}
          />
        </>
      )}
      {children}
    </div>
  );
};
