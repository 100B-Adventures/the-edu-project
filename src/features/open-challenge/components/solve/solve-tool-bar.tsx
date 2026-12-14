'use client';

import { type ReactNode, useRef, useState } from 'react';

import {
  type PadControls,
  PenOptionsPopover,
} from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { Camera, Eraser, Pencil, Undo2 } from 'lucide-react';

/**
 * 풀이·풀이노트·재풀이·개념노트 쓰기가 같이 쓰는 필기 도구 막대(D-162: 도구 막대는 부품 하나).
 * 도구 상태는 usePadControls 가 쥐고 패드는 받기만 한다.
 * 화면마다 다른 것은 variant(모양·testid 접두)와 children(막대 끝에 붙는 올리기·저장 단추 자리)뿐이다.
 */
export const SolveToolBar = ({
  controls,
  onPickPhoto = () => undefined,
  photoFull = false,
  photoLabel = true,
  showPhoto = true,
  variant = 'solve',
  children,
}: {
  controls: PadControls;
  onPickPhoto?: (file: File) => void;
  /** 사진을 다섯 장 다 올린 상태 */
  photoFull?: boolean;
  /** 사진 단추에 글자를 붙인다. 풀이노트(제출 뒤) 막대는 시안처럼 아이콘만(solve.html 제출 뒤 막대). */
  photoLabel?: boolean;
  /** 사진 단추를 그리지 않는다(풀이 고치기 저장에는 사진을 보내는 길이 아직 없다). */
  showPhoto?: boolean;
  /** 'note' = 개념노트 쓰기 막대(밑줄로 고른 도구 표시, 줄바꿈 가능, 쓰기 도구 이름) */
  variant?: 'solve' | 'note';
  /** 막대 끝에 붙는 것(종이 노트 올리기·저장 단추 등) */
  children?: ReactNode;
}) => {
  const note = variant === 'note';
  const id = note ? 'note-write' : 'solve';
  const picked = (on: boolean) =>
    note
      ? cn(
          'border-b-2',
          on
            ? 'text-orange-11 border-orange-11'
            : 'text-gray-9 border-transparent'
        )
      : on
        ? 'bg-orange-1 text-orange-11'
        : 'text-gray-9';
  const [penOpen, setPenOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const iconButton =
    'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center disabled:opacity-30';
  return (
    <div
      role="toolbar"
      aria-label={note ? '쓰기 도구' : '펜 도구'}
      data-testid={`${id}-tools`}
      className={cn(
        'gap-inline-gap relative flex items-center',
        note && 'min-w-0 flex-1 flex-wrap'
      )}
    >
      <Button
        variant="unstyled"
        type="button"
        aria-label="펜(한 번 더 누르면 색·굵기)"
        aria-pressed={controls.tool === 'pen'}
        data-testid={`${id}-tool-pen`}
        onClick={() => {
          if (controls.tool === 'pen') setPenOpen((open) => !open);
          else {
            controls.setTool('pen');
            setPenOpen(false);
          }
        }}
        className={cn(iconButton, picked(controls.tool === 'pen'))}
      >
        <Pencil size={20} />
      </Button>
      <Button
        variant="unstyled"
        type="button"
        aria-label="지우개"
        aria-pressed={controls.tool === 'eraser'}
        data-testid={`${id}-tool-eraser`}
        onClick={() => {
          controls.setTool('eraser');
          setPenOpen(false);
        }}
        className={cn(iconButton, picked(controls.tool === 'eraser'))}
      >
        <Eraser size={20} />
      </Button>
      <Button
        variant="unstyled"
        type="button"
        aria-label="되돌리기"
        data-testid={`${id}-tool-undo`}
        disabled={!controls.canUndo}
        onClick={controls.undo}
        className={cn(iconButton, 'text-gray-9')}
      >
        <Undo2 size={20} />
      </Button>
      {penOpen && (
        <PenOptionsPopover
          testId={`${id}-pen-popover`}
          color={controls.color}
          size={controls.size}
          onColor={controls.setColor}
          onSize={controls.setSize}
          canRedo={controls.canRedo}
          onRedo={controls.redo}
          hasStrokes={controls.hasStrokes}
          onClear={controls.clear}
        />
      )}
      {showPhoto && (
        <>
          <Button
            variant="unstyled"
            type="button"
            data-testid="solve-photo-button"
            disabled={photoFull}
            title="종이에 쓴 풀이를 찍어 이 칸에 붙여요"
            onClick={() => fileRef.current?.click()}
            className="border-line-line1 text-gray-9 rounded-control-compact min-h-touch-min gap-inline-gap-xs font-body2-heading flex items-center border bg-white px-3"
          >
            <Camera size={20} />
            {photoLabel ? (
              <span>종이 풀이 사진 올리기</span>
            ) : (
              <span className="sr-only">종이 풀이 사진 올리기</span>
            )}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            data-testid="solve-photo-input"
            className="hidden"
            tabIndex={-1}
            aria-label="종이 풀이 사진 고르기"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onPickPhoto(file);
              event.target.value = '';
            }}
          />
        </>
      )}
      {children}
    </div>
  );
};
