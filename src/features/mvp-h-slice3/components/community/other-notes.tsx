'use client';

import { useCallback } from 'react';

import { slice3Repository } from '../../api/slice3.repository';
import { useSlice3Resource } from '../../hooks/use-slice3-resource';
import { NotePhotoCard } from './note-photo-card';

/**
 * 공개 노트 아래 "다른 노트"(시안 3.1.9 pub.note "같은 단원 다른 노트": 휴대폰 2장, 그보다 넓으면 4장).
 * 서버가 단원 값을 주지 않아 "같은 단원" 이라고 쓰지 않는다. 지금 노트를 뺀 최근 공개 노트로 채운다.
 * 불러오지 못하거나 0건이면 칸 자체를 그리지 않는다(빈 상자 금지).
 */
export const OtherNotes = ({ currentId }: { currentId: number }) => {
  const load = useCallback(() => slice3Repository.feed('NOTE', 'ALL'), []);
  const resource = useSlice3Resource(load);
  const items = (resource.data ?? [])
    .filter((item) => item.id !== currentId)
    .slice(0, 4);
  if (resource.loading || resource.error || items.length === 0) return null;
  return (
    <section
      aria-label="다른 노트"
      data-testid="public-note-others"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="font-headline2-heading text-text-main">다른 노트</h2>
      <div className="gap-grid-gap grid grid-cols-2 sm:grid-cols-4">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={index < 2 ? undefined : 'max-sm:hidden'}
          >
            <NotePhotoCard item={item} />
          </div>
        ))}
      </div>
    </section>
  );
};
