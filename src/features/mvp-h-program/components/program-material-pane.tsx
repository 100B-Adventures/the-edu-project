'use client';

import { type ChangeEvent, useRef, useState } from 'react';

import Link from 'next/link';

import {
  type ProgramAssignmentLink,
  ProgramLearningActions,
} from '@/features/mvp-h-program/components/program-learning-actions';
import type { TeacherMaterial } from '@/features/open-challenge/api/teacher-materials-api';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib';
import { Play } from 'lucide-react';

import { ProgramTeacherMaterials } from './program-teacher-materials';

export type MaterialTab = 'book' | 'vid' | 'print';
export type MaterialPin = {
  id: number;
  tab: MaterialTab;
  text: string;
  /** 선생님 자료를 붙인 핀이면 그 자료 id·사진(노트 위 표지에 작게 보인다) */
  materialId?: string;
  thumb?: string;
};

/** 탭 → 제출 때 남기는 참고 위치 이름. 서버가 받는 `referenceAnchors` 문구와 같다. */
export const MATERIAL_ANCHOR_LABEL: Record<MaterialTab, string> = {
  book: '교재 쪽',
  vid: '영상 시각',
  print: '프린트 번호',
};
/** 노트 쪽에 붙는 표지(시안 ▶ 교재 112쪽) 앞 이름 */
export const MATERIAL_TAG_PREFIX: Record<MaterialTab, string> = {
  book: '교재',
  vid: '영상',
  print: '프린트',
};
export const MAX_PINS = 4;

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
const CHAP: Record<MaterialTab, { title: string; hint: string }> = {
  book: { title: '교재에서 쓸 것', hint: '누르면 그 쪽을 노트에 붙여요' },
  vid: { title: '영상 구간', hint: '누르면 그 시각을 노트에 붙여요' },
  print: { title: '프린트에서 쓸 것', hint: '누르면 그 번호를 노트에 붙여요' },
};
const ADD_PLACEHOLDER: Record<MaterialTab, string> = {
  book: '쪽 (예: 112쪽)',
  vid: '시각 (예: 02:58)',
  print: '번호 (예: 프린트 1번)',
};

/** 자료 사진. 1024 이상이고 화면이 낮으면(태블릿 가로) 줄여서 아래 구간 목록 첫 줄이 첫 화면에 보이게 한다. */
const PHOTO_CLASS =
  'shell:[@media(max-height:820px)]:max-h-60 block max-h-105 w-full object-cover object-top';

/** 이미지 파일이 아직 없으면(옮기는 중) 빈 자리로 둔다. */
const AssetImage = ({
  src,
  alt,
  className,
  fallback,
}: {
  src: string;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
}) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback ?? null}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
};

type ProgramMaterialPaneProps = {
  kicker: string;
  title: string;
  tab: MaterialTab;
  onTabChange: (tab: MaterialTab) => void;
  photos: Partial<Record<'book' | 'print', string>>;
  onPhoto: (tab: 'book' | 'print', file: File) => void;
  pins: MaterialPin[];
  onAddPin: (tab: MaterialTab, text: string) => void;
  onRemovePin: (id: number) => void;
  referenceAnchors: string[];
  teacherMaterials: {
    items: TeacherMaterial[];
    loading: boolean;
    error: boolean;
    onRetry: () => void;
    onAttach: (item: TeacherMaterial) => void;
  };
  videoUnlocked: boolean;
  assignments: ProgramAssignmentLink[];
  dayNo: number;
  /** ≤1023 에서 노트 쪽을 보고 있으면 구간 목록을 접는다(시안 .chap). */
  chapHiddenOnMobile: boolean;
  statusLine: string | null;
  className?: string;
};

const DIRECT_MEDIA = /\.(mp4|webm|mov|m3u8)(\?|#|$)/i;

/** 차시 content_ref 가 주소일 때의 재생 자리. 바로 재생되는 파일이면 페이지 안에서, 아니면 새 창 링크로 연다. */
const ProgramVideoPlayer = ({ url }: { url: string }) =>
  DIRECT_MEDIA.test(url) ? (
    <video
      data-testid="p58-video-player"
      className="rounded-section bg-gray-12 aspect-video w-full flex-none"
      src={url}
      controls
      playsInline
      preload="metadata"
    />
  ) : (
    <Button
      asChild
      size="cta"
    >
      <a
        data-testid="p58-video-link"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        영상 새 창에서 보기
      </a>
    </Button>
  );

export const ProgramMaterialPane = ({
  kicker,
  title,
  tab,
  onTabChange,
  photos,
  onPhoto,
  pins,
  onAddPin,
  onRemovePin,
  referenceAnchors,
  teacherMaterials,
  videoUnlocked,
  assignments,
  dayNo,
  chapHiddenOnMobile,
  statusLine,
  className,
}: ProgramMaterialPaneProps) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [pinned, setPinned] = useState('');
  const tabPins = pins.filter((pin) => pin.tab === tab);
  const full = pins.length >= MAX_PINS;

  const addPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onPhoto(tab === 'print' ? 'print' : 'book', file);
  };
  const addPin = () => {
    if (!draft.trim() || full) return;
    onAddPin(tab, draft.trim());
    setPinned(
      `▶ ${MATERIAL_ANCHOR_LABEL[tab]} ${draft.trim()} 을 노트에 붙였어요. 노트 칸에서 이어 써요.`
    );
    setDraft('');
  };

  return (
    <section
      aria-label="참고 자료"
      data-testid="p58-material-pane"
      className={cn(
        // 태블릿 가로(1024x768)처럼 제목·탭·사진이 칸을 다 차지하면 칸 전체를 스크롤한다. 아래 구간 목록은 줄이지 않는다.
        'shell:-ml-1 shell:overflow-y-auto shell:pr-3.5 shell:pb-1 shell:pl-1 flex min-h-0 flex-col gap-3.5',
        // 390: 시안 p58-day 는 구간 목록(.chap)이 보기 전환 칸(.mseg) 아래에 온다. 칸을 풀어 두 줄을 같은 열에 놓고 order 로 맞춘다.
        'max-shell:contents',
        className
      )}
    >
      <div>
        <p className="font-body2-heading text-orange-7">{kicker}</p>
        {/* 차시 이름이 길어도 두 줄에서 끊는다(시안은 한 줄). 전체 이름은 title 로 남긴다(12-19 QA: 시드 이름이 네 줄로 밀려 교재 사진이 내려감). */}
        <h1
          title={title}
          className="font-headline1-heading shell:text-[1.875rem] text-gray-12 text-heading-wrap line-clamp-2"
        >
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
        className="max-shell:gap-1 flex flex-wrap items-center gap-1.5"
      >
        <span className="font-label-heading text-gray-7 max-shell:mr-0 mr-0.5">
          보고 쓸 자료
        </span>
        {TAB_ORDER.map((key) => (
          <Button
            variant="unstyled"
            size="none"
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => onTabChange(key)}
            className={cn(
              'font-label-heading shell:min-h-8.5 max-shell:px-2.5 min-h-11 rounded-full border px-3',
              tab === key
                ? 'bg-gray-12 border-gray-12 text-white'
                : 'border-line-line1 text-gray-9 hover:bg-gray-1 bg-white transition-colors duration-150'
            )}
          >
            {TAB_LABEL[key]}
          </Button>
        ))}
        <Button
          variant="unstyled"
          size="none"
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={tab === 'vid'}
          className="font-label-heading border-line-line1 text-gray-9 shell:min-h-8.5 hover:border-orange-3 hover:bg-gray-1 min-h-11 rounded-full border border-dashed bg-white px-3 transition-colors duration-150 disabled:opacity-40"
        >
          + 사진 올리기
        </Button>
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
        <div className="max-shell:sticky max-shell:top-14 max-shell:z-10 max-shell:bg-white flex flex-col gap-3">
          {videoUrl && videoUnlocked ? (
            <ProgramVideoPlayer url={videoUrl} />
          ) : (
            <>
              <div
                data-testid="p58-video-placeholder"
                className="rounded-section bg-gray-12 relative aspect-video flex-none overflow-hidden"
              >
                <AssetImage
                  src={ODOK_ASSETS.illust.studyRoom}
                  alt="강의 영상 썸네일"
                  className="size-full object-cover opacity-90"
                />
                <span
                  aria-hidden
                  className="bg-orange-7 absolute inset-0 m-auto flex size-18 items-center justify-center rounded-full text-white opacity-80"
                >
                  <Play
                    size={30}
                    fill="currentColor"
                  />
                </span>
                <div
                  aria-hidden
                  className="font-label-heading absolute right-0 bottom-0 left-0 flex items-center gap-2.5 bg-gradient-to-t from-black/75 to-transparent px-3.5 pt-6 pb-2.5 text-white"
                >
                  <span>00:00</span>
                  <span className="h-1.5 flex-1 rounded-full bg-white/30" />
                  <span>--:--</span>
                  <span className="rounded-md bg-white/20 px-2">1.25×</span>
                </div>
              </div>
              <p className="font-body1-heading text-gray-12">
                영상은 준비 중이에요.
              </p>
            </>
          )}
          {!videoUnlocked && (
            <p className="font-body2-normal text-gray-9">
              제출 전에는 영상이 잠겨 있어요.
            </p>
          )}
          {!videoUnlocked && (
            <Button
              asChild
              variant="outlined"
              size="cta"
            >
              <Link
                href="/dashboard/student/program"
                data-testid="p58-video-locked-back"
              >
                58일 진행
              </Link>
            </Button>
          )}
          <ProgramLearningActions
            dayNo={dayNo}
            videoUnlocked={videoUnlocked}
            assignments={assignments}
            onVideoUrl={setVideoUrl}
          />
        </div>
      ) : (
        <figure
          data-testid={
            photos[tab] ? 'p58-material-photo' : 'p58-material-empty'
          }
          className="border-line-line1 rounded-section m-0 flex-none overflow-hidden border bg-white"
        >
          {photos[tab] ? (
            <>
              {/* 올린 사진은 이 기기에서만 본다(blob). 서버 저장 원천은 아직 없다. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[tab]}
                alt={`내가 올린 ${TAB_LABEL[tab]} 사진`}
                className={PHOTO_CLASS}
              />
              <figcaption className="font-caption-normal text-gray-7 border-gray-2 border-t px-3 py-2">
                {TAB_LABEL[tab]} · 이 기기에서만 보여요
              </figcaption>
            </>
          ) : (
            <>
              <AssetImage
                src={
                  tab === 'book'
                    ? ODOK_ASSETS.illust.workbookRedCircles
                    : ODOK_ASSETS.thumb.q4049
                }
                alt={`${TAB_LABEL[tab]} 자리`}
                className={PHOTO_CLASS}
                fallback={<div className="min-h-40" />}
              />
              <figcaption className="font-caption-normal text-gray-7 border-gray-2 border-t px-3 py-2">
                {PHOTO_EMPTY[tab as 'book' | 'print']}
              </figcaption>
            </>
          )}
        </figure>
      )}
      <div
        data-testid="p58-chapters"
        className={cn(
          'max-shell:order-1 flex flex-none flex-col gap-1.5',
          chapHiddenOnMobile && 'max-shell:hidden'
        )}
      >
        <h2 className="font-body1-heading text-gray-12 flex items-center">
          {CHAP[tab].title}
          <small className="font-label-heading text-gray-7 ml-auto">
            {CHAP[tab].hint}
          </small>
        </h2>
        {referenceAnchors.map((anchor) => {
          const already = tabPins.some((pin) => pin.text === anchor);
          return (
            <div
              key={anchor}
              data-testid="p58-chapter-row"
              className={cn(
                'border-line-line1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5',
                already && 'border-orange-7 bg-orange-1'
              )}
            >
              <span className="font-body2-heading text-gray-12 min-w-0 truncate">
                참고 · {anchor}
              </span>
              <Button
                type="button"
                variant="outlined"
                size="small"
                className="text-orange-10"
                aria-label={`${anchor} 노트에 붙이기`}
                disabled={already || full}
                onClick={() => {
                  onAddPin(tab, anchor);
                  setPinned(
                    `▶ ${MATERIAL_ANCHOR_LABEL[tab]} ${anchor} 을 노트에 붙였어요. 노트 칸에서 이어 써요.`
                  );
                }}
              >
                노트에 붙이기
              </Button>
            </div>
          );
        })}
        {tabPins.map((pin) => (
          <div
            key={pin.id}
            className="border-orange-7 bg-orange-1 animate-fade-in grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border px-3 py-2.5"
          >
            <time className="font-label-heading text-orange-10">
              {pin.text}
            </time>
            <span className="font-body2-heading text-gray-12">
              {MATERIAL_ANCHOR_LABEL[pin.tab]}
            </span>
            <Button
              type="button"
              variant="outlined"
              size="small"
              onClick={() => onRemovePin(pin.id)}
            >
              빼기
            </Button>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Input
            aria-label={MATERIAL_ANCHOR_LABEL[tab]}
            maxLength={100}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={ADD_PLACEHOLDER[tab]}
          />
          <Button
            type="button"
            variant="outlined"
            onClick={addPin}
            disabled={!draft.trim() || full}
          >
            노트에 붙이기
          </Button>
        </div>
        {pinned && (
          <p
            role="status"
            data-testid="p58-pin-notice"
            className="font-caption-normal text-orange-10"
          >
            {pinned}
          </p>
        )}
        {full && (
          <p className="font-caption-normal text-gray-7">
            붙일 수 있는 자리는 {MAX_PINS}개까지예요.
          </p>
        )}
        {tab === 'book' && (
          <ProgramTeacherMaterials
            items={teacherMaterials.items}
            loading={teacherMaterials.loading}
            error={teacherMaterials.error}
            onRetry={teacherMaterials.onRetry}
            attachedIds={pins.flatMap((pin) =>
              pin.materialId ? [pin.materialId] : []
            )}
            full={full}
            onAttach={(item) => {
              teacherMaterials.onAttach(item);
              setPinned(
                `▶ ${item.title} 을 노트에 붙였어요. 노트 칸에서 같이 보며 써요.`
              );
            }}
          />
        )}
      </div>
    </section>
  );
};
