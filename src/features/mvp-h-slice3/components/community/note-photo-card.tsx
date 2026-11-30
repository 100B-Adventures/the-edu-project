'use client';

import { useState } from 'react';

import Link from 'next/link';

import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';

import { slice3Repository } from '../../api/slice3.repository';
import { formatFeedDate } from '../../model/best-week';
import type { FeedItem } from '../../model/types';
import { FeedNoteMedia, noteKindLabel } from './feed-note-media';
import { LoginPromptDialog } from './login-prompt-dialog';

/** 사진 카드(3:4). 사진이 비면 글 요약 틀. 응원·신고는 로그인한 사람만, 비로그인은 안내 창. */
export const NotePhotoCard = ({ item }: { item: FeedItem }) => {
  const { status } = useSession();
  const [cheered, setCheered] = useState(false);
  const [reported, setReported] = useState(false);
  const [prompt, setPrompt] = useState<'응원' | '신고' | null>(null);
  const guest = status !== 'authenticated';

  const cheer = async () => {
    if (guest) return setPrompt('응원');
    try {
      await slice3Repository.cheer(item.id);
      setCheered(true);
    } catch {
      setCheered(false);
    }
  };
  const report = async () => {
    if (guest) return setPrompt('신고');
    try {
      await slice3Repository.reportContent('NOTE', item.id, 'INAPPROPRIATE');
      setReported(true);
    } catch {
      setReported(false);
    }
  };

  const meta = [
    item.authorAlias?.trim() || '익명',
    formatFeedDate(item.publishedAt),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article
      className="border-line-line1 bg-system-background-alt rounded-card flex flex-col overflow-hidden border"
      data-testid="feed-photo-card"
    >
      <Link
        href={`/community/notes/${item.id}`}
        aria-label={`${item.title} 노트 보기`}
      >
        <FeedNoteMedia
          item={item}
          ratioClass="aspect-[3/4]"
          badgeLabel={noteKindLabel(item)}
        />
      </Link>
      <div className="gap-inline-gap p-card-pad flex flex-col">
        <b className="font-body2-heading text-text-main line-clamp-2">
          {item.title}
        </b>
        <span className="font-caption-normal text-gray-9">{meta}</span>
        <Button
          variant="outlined"
          onClick={cheer}
          disabled={cheered}
        >
          {cheered ? '응원을 보냈어요' : `응원 ${item.cheers}`}
        </Button>
        <Button
          variant="outlined"
          onClick={report}
          disabled={reported}
        >
          {reported ? '신고를 접수했어요' : '신고'}
        </Button>
      </div>
      <LoginPromptDialog
        open={prompt !== null}
        action={prompt ?? '응원'}
        onClose={() => setPrompt(null)}
      />
    </article>
  );
};
