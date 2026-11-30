'use client';

import { type ChangeEvent, useRef } from 'react';

import {
  ProgramLearningActions,
  type ProgramAssignmentLink,
} from '@/features/mvp-h-program/components/program-learning-actions';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib';
import { Play } from 'lucide-react';

export type MaterialTab = 'book' | 'vid' | 'print';

/** 탭 → 제출 때 남기는 참고 위치 이름. 서버가 받는 `referenceAnchors` 문구와 같다. */
export const MATERIAL_ANCHOR_LABEL: Record<MaterialTab, string> = {
  book: '교재 쪽',
  vid: '영상 시각',
  print: '프린트 번호',
};

const TAB_LABEL: Record<MaterialTab, string> = {
  book: '내 교재',
  vid: '인강·교무실 영상',
  print: '학원 프린트',
};
const TAB_ORDER: MaterialTab[] = ['book', 'vid', 'print'];
const PHOTO_EMPTY: Record<'book' | 'print', string> = {
  book: '교재 쪽을 사진으로 올리면 여기서 보면서 써요.',
  print: '학원 프린트를 사진으로 올리면 여기서 보면서 써요.',
};

type ProgramMaterialPaneProps = {
  /** 일차·날짜·오늘 과제 한 줄 */
  kicker: string;
  title: string;
  tab: MaterialTab;
  onTabChange: (tab: MaterialTab) => void;
  photos: Partial<Record<'book' | 'print', string>>;
  onPhoto: (tab: 'book' | 'print', file: File) => void;
  anchors: Record<MaterialTab, string>;
  onAnchorChange: (tab: MaterialTab, value: string) => void;
  referenceAnchors: string[];
  videoUnlocked: boolean;
  assignments: ProgramAssignmentLink[];
  dayNo: number;
  /** ≤1023 에서 노트 쪽을 보고 있으면 자료 칸의 입력 줄을 접는다. */
  anchorsHiddenOnMobile: boolean;
  /** 불러오는 중·열 수 없음 한 줄. 틀은 그대로 둔다. */
  statusLine: string | null;
  className?: string;
};

export const ProgramMaterialPane = ({
  kicker,
  title,
  tab,
  onTabChange,
  photos,
  onPhoto,
  anchors,
  onAnchorChange,
  referenceAnchors,
  videoUnlocked,
  assignments,
  dayNo,
  anchorsHiddenOnMobile,
  statusLine,
  className,
}: ProgramMaterialPaneProps) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const addPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    onPhoto(tab === 'print' ? 'print' : 'book', file);
  };

  return (
    <section
      aria-label="참고 자료"
      data-testid="p58-material-pane"
      className={cn('flex min-h-0 flex-col gap-3.5 shell:pr-3.5', className)}
    >
      <div>
        <p className="font-body2-heading text-orange-7">{kicker}</p>
        <h1 className="font-headline1-heading text-gray-12 text-heading-wrap">
          {title}
        </h1>
      </div>
      {statusLine && (
        <p
          role="status"
          className="font-body2-heading text-gray-9"
        >
          {statusLine}
        </p>
      )}
      <div
        role="tablist"
        aria-label="참고 자료 고르기"
        className="flex flex-wrap items-center gap-1.5"
      >
        <span className="font-label-heading text-gray-7 mr-0.5">
          보고 쓸 자료
        </span>
        {TAB_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => onTabChange(key)}
            className={cn(
              'font-label-heading min-h-11 rounded-full border px-3',
              tab === key
                ? 'bg-gray-12 border-gray-12 text-white'
                : 'border-line-line1 text-gray-9 bg-white'
            )}
          >
            {TAB_LABEL[key]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={tab === 'vid'}
          className="font-label-heading border-line-line1 text-gray-9 min-h-11 rounded-full border border-dashed bg-white px-3 disabled:opacity-40"
        >
          + 사진 올리기
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="자료 사진 고르기"
          onChange={addPhoto}
        />
      </div>
      {tab === 'vid' ? (
        <div className="flex flex-col gap-3">
          <div
            data-testid="p58-video-placeholder"
            className="rounded-section relative flex aspect-video flex-none items-center justify-center overflow-hidden bg-gray-12"
          >
            <span
              aria-hidden
              className="bg-orange-7 flex size-18 items-center justify-center rounded-full text-white opacity-60"
            >
              <Play
                size={30}
                fill="currentColor"
              />
            </span>
            <p className="font-body1-heading absolute right-0 bottom-0 left-0 bg-black/60 p-3 text-white">
              영상은 준비 중이에요.
            </p>
          </div>
          {!videoUnlocked && (
            <p className="font-body2-normal text-gray-9">
              제출 전에는 영상이 잠겨 있어요.
            </p>
          )}
          <ProgramLearningActions
            dayNo={dayNo}
            videoUnlocked={videoUnlocked}
            assignments={assignments}
          />
        </div>
      ) : photos[tab] ? (
        <figure className="border-line-line1 rounded-section m-0 flex-none overflow-hidden border bg-white">
          {/* 올린 사진은 이 기기에서만 본다(blob). 서버 저장 원천은 아직 없다. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photos[tab]}
            alt={`내가 올린 ${TAB_LABEL[tab]} 사진`}
            className="block max-h-105 w-full object-cover object-top"
          />
          <figcaption className="font-caption-normal text-gray-7 border-gray-2 border-t px-3 py-2">
            {TAB_LABEL[tab]} · 이 기기에서만 보여요
          </figcaption>
        </figure>
      ) : (
        <div
          data-testid="p58-material-empty"
          className="border-line-line1 rounded-section font-body2-normal text-gray-7 flex min-h-40 flex-none items-center justify-center border border-dashed bg-white p-6 text-center"
        >
          {PHOTO_EMPTY[tab]}
        </div>
      )}
      <div
        className={cn(
          'flex min-h-0 flex-col gap-1.5',
          anchorsHiddenOnMobile && 'max-shell:hidden'
        )}
      >
        <h2 className="font-body1-heading text-gray-12">참고한 위치</h2>
        <label className="flex flex-col gap-1">
          <span className="font-label-heading text-gray-7">
            {MATERIAL_ANCHOR_LABEL[tab]}
          </span>
          <Input
            aria-label={MATERIAL_ANCHOR_LABEL[tab]}
            maxLength={100}
            value={anchors[tab]}
            onChange={(event) => onAnchorChange(tab, event.target.value)}
            placeholder={`${MATERIAL_ANCHOR_LABEL[tab]} (제출할 때 남겨요)`}
          />
        </label>
        {referenceAnchors.map((anchor) => (
          <p
            key={anchor}
            className="font-caption-normal text-gray-9"
          >
            참고 · {anchor}
          </p>
        ))}
      </div>
    </section>
  );
};
