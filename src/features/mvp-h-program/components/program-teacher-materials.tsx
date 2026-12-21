'use client';

import { useState } from 'react';

import type { TeacherMaterial } from '@/features/open-challenge/api/teacher-materials-api';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib';

/** 시안 p58-day 구간 목록은 세 줄이다. 선생님 자료도 세 줄까지만 보인다. */
export const TEACHER_MATERIAL_ROWS = 3;

/**
 * 오늘(수업일이 이 일차 날짜)의 선생님 사진 자료를 먼저, 없으면 가장 최근 것을 세 개까지.
 * 서버 목록은 수업일 최근순이다(GET /api/student/teacher-materials).
 */
export const pickTeacherMaterials = (
  items: TeacherMaterial[] | undefined,
  dayDate: string | null
): TeacherMaterial[] => {
  const photos = (items ?? []).filter(
    (item) => item.kind === 'image' && item.thumb
  );
  const today = dayDate
    ? photos.filter((item) => item.taughtOn === dayDate)
    : [];
  return (today.length > 0 ? today : photos).slice(0, TEACHER_MATERIAL_ROWS);
};

/** 사진 주소가 깨지면 회색 칸으로 대신한다. */
const MaterialThumb = ({ src }: { src: string }) => {
  const [failed, setFailed] = useState(false);
  const box = 'bg-gray-2 size-11 shrink-0 rounded-lg';
  if (failed || !src)
    return (
      <span
        data-testid="p58-teacher-material-thumb-fallback"
        aria-hidden
        className={box}
      />
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={cn(box, 'object-cover')}
      onError={() => setFailed(true)}
    />
  );
};

type Props = {
  items: TeacherMaterial[];
  loading: boolean;
  /** 조회가 실패했다. 빈 목록과 달리 다시 시도를 보인다. */
  error?: boolean;
  onRetry?: () => void;
  /** 이미 노트에 붙인 자료 id */
  attachedIds: string[];
  full: boolean;
  onAttach: (item: TeacherMaterial) => void;
};

/** 교재 탭의 "선생님이 보낸 자료" 줄: 누르면 크게 보고, 노트에 붙이기로 그 사진을 개념노트 위에 붙인다(회장 12-21 "같이 참고해서"). */
export const ProgramTeacherMaterials = ({
  items,
  loading,
  error = false,
  onRetry,
  attachedIds,
  full,
  onAttach,
}: Props) => {
  const [big, setBig] = useState<TeacherMaterial | null>(null);
  return (
    <div
      data-testid="p58-teacher-materials"
      className="flex flex-col gap-1.5"
    >
      <p className="font-label-heading text-gray-7">선생님이 보낸 자료</p>
      {items.length === 0 && error && (
        <div
          role="alert"
          data-testid="p58-teacher-materials-error"
          className="flex flex-wrap items-center gap-2"
        >
          <p className="font-caption-normal text-system-warning">
            선생님 자료를 불러오지 못했어요.
          </p>
          <Button
            type="button"
            variant="outlined"
            size="small"
            className="min-h-11"
            onClick={onRetry}
          >
            다시 시도
          </Button>
        </div>
      )}
      {items.length === 0 && !error && (
        <p
          data-testid="p58-teacher-materials-empty"
          aria-live="polite"
          className="font-caption-normal text-gray-7"
        >
          {loading
            ? '선생님 자료를 불러오는 중이에요.'
            : '아직 선생님이 보낸 자료가 없어요. 수업 때 올려 주시면 여기에 떠요.'}
        </p>
      )}
      {items.map((item) => {
        const attached = attachedIds.includes(item.id);
        return (
          <div
            key={item.id}
            data-testid="p58-teacher-material-row"
            className={cn(
              'border-line-line1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border bg-white px-3 py-2',
              attached && 'border-orange-7 bg-orange-1'
            )}
          >
            <Button
              variant="unstyled"
              size="none"
              type="button"
              aria-label={`${item.title} 크게 보기`}
              onClick={() => setBig(item)}
              className="flex min-h-11 min-w-0 items-center gap-2.5 text-left"
            >
              <MaterialThumb src={item.thumb ?? ''} />
              <span className="min-w-0">
                <b className="font-body2-heading text-gray-12 block truncate">
                  {item.title}
                </b>
                <small className="font-caption-normal text-gray-7 block truncate">
                  {item.sub}
                </small>
              </span>
            </Button>
            <Button
              type="button"
              variant="outlined"
              size="small"
              className="min-h-11"
              aria-label={`${item.title} 노트에 붙이기`}
              disabled={attached || full}
              onClick={() => onAttach(item)}
            >
              {attached ? '붙였어요' : '노트에 붙이기'}
            </Button>
          </div>
        );
      })}
      <Dialog
        isOpen={big !== null}
        onOpenChange={(open) => !open && setBig(null)}
      >
        <Dialog.Content className="gap-3 p-4">
          <Dialog.Header>
            <Dialog.Title>{big?.title ?? '선생님 자료'}</Dialog.Title>
            <Dialog.Description className="sr-only">
              선생님이 보낸 사진을 크게 봅니다
            </Dialog.Description>
          </Dialog.Header>
          {big?.thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              data-testid="p58-teacher-material-big"
              src={big.thumb}
              alt={big.title}
              className="max-h-[70vh] w-full object-contain"
            />
          )}
          <Button
            type="button"
            variant="outlined"
            onClick={() => setBig(null)}
          >
            닫기
          </Button>
        </Dialog.Content>
      </Dialog>
    </div>
  );
};
