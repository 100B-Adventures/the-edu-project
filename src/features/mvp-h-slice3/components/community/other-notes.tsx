'use client';

import { useCallback } from 'react';

import { slice3Repository } from '../../api/slice3.repository';
import { useSlice3Resource } from '../../hooks/use-slice3-resource';
import { NotePhotoCard } from './note-photo-card';

/**
 * 공개 노트 아래 "다른 노트" 두 장(시안 3.25.2 pub.note "같은 단원 다른 노트").
 * 서버가 단원 값을 주지 않아 "같은 단원" 이라고 쓰지 않는다. 지금 노트를 뺀 최근 공개 노트로 채운다.
 * 불러오지 못하거나 0건이면 칸 자체를 그리지 않는다(빈 상자 금지).
 */
export const OtherNotes = ({ currentId }: { currentId: number }) => {
  const load = useCallback(
    () => slice3Repository.feed('NOTE', 'ALL'),
    []
  );
  const resource = useSlice3Resource(load);
  const items = (resource.data ?? [])
    .filter((item) => item.id !== currentId)
    .slice(0, 2);
  if (resource.loading || resource.error || items.length === 0) return null;
  return (
    <section
      aria-label="다른 노트"
      data-testid="public-note-others"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="font-headline2-heading text-text-main">다른 노트</h2>
      <div className="gap-grid-gap grid grid-cols-2">
        {items.map((item) => (
          <NotePhotoCard
            key={item.id}
            item={item}
          />
        ))}
      </div>
    </section>
  );
};
