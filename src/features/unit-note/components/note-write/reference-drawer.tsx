'use client';

import { useRef, useState } from 'react';

import { handwritingRepository } from '@/entities/handwriting';
import { useNoteReferences } from '@/features/unit-note/hooks/use-note-collaboration';
import { showBottomToast } from '@/shared/components/ui';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { usePendingIds } from '@/shared/hooks/use-pending-ids';

const MEDIA_DOCUMENT = /\.(pdf|mp4|webm|mov|docx?|pptx?)(?:[?#].*)?$/i;

export const isAllowedReferenceUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(
        url.hostname
      ) ||
        MEDIA_DOCUMENT.test(url.pathname))
    );
  } catch {
    return false;
  }
};

/** FDD NW11(3.1.9 solve.html:841 .rempty): 유튜브 링크·사진 각각이 0개일 때의 안내 문구. */
export const referenceEmptyLines = (kinds: ReadonlyArray<string>): string[] => {
  const lines: string[] = [];
  if (!kinds.includes('URL')) lines.push('아직 붙인 유튜브 링크가 없어요');
  if (!kinds.includes('MEDIA')) lines.push('아직 올린 사진이 없어요');
  return lines;
};

export const ReferenceDrawer = ({ pageId }: { pageId: number }) => {
  const references = useNoteReferences(pageId);
  const removing = usePendingIds<number>();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [page, setPage] = useState('');
  const valid = isAllowedReferenceUrl(url);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  // 시안 solve.html:659·829 '내 사진 올리기': 올린 사진을 이 쪽의 참고자료(MEDIA)로 붙인다.
  const handlePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await handwritingRepository.uploadImportPhoto(file);
      await references.add.mutateAsync({
        kind: 'MEDIA',
        title: file.name,
        mediaId: uploaded.mediaAssetId,
      });
      showBottomToast('참고자료에 사진을 붙였어요.');
    } catch {
      showBottomToast('사진을 붙이지 못했어요. 다시 시도해 주세요.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <section
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
      aria-label="참고자료 서랍"
    >
      <h2 className="font-body1-heading text-gray-12">참고자료</h2>
      <div className="gap-inline-gap shell:grid-cols-[1fr_2fr_auto] grid">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="자료 이름"
          aria-label="자료 이름"
        />
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https 영상·문서 링크"
          aria-label="자료 링크"
          aria-invalid={url.length > 0 && !valid}
        />
        <Button
          disabled={!title.trim() || !valid || references.add.isPending}
          onClick={() =>
            references.add.mutate(
              { kind: 'URL', title: title.trim(), url },
              {
                onSuccess: () => {
                  setTitle('');
                  setUrl('');
                },
              }
            )
          }
        >
          붙이기
        </Button>
      </div>
      <div className="gap-inline-gap flex">
        <Input
          value={page}
          onChange={(event) => setPage(event.target.value)}
          placeholder="전자책 쪽수 (예: 107쪽)"
          aria-label="전자책 쪽수"
          maxLength={40}
        />
        <Button
          variant="outlined"
          disabled={!page.trim() || references.add.isPending}
          onClick={() =>
            references.add.mutate(
              { kind: 'TEXTBOOK', title: '전자책', anchor: page.trim() },
              { onSuccess: () => setPage('') }
            )
          }
        >
          쪽수 붙이기
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="참고자료 사진 고르기"
        data-testid="reference-photo-input"
        onChange={(event) => void handlePhoto(event)}
      />
      <Button
        variant="outlined"
        className="self-start"
        isLoading={uploading}
        loadingText="올리는 중"
        onClick={() => fileRef.current?.click()}
        data-testid="reference-photo-button"
      >
        내 사진 올리기
      </Button>
      {url.length > 0 && !valid && (
        <p className="font-caption-normal text-system-warning">
          https 영상 또는 문서 파일 링크만 저장할 수 있어요.
        </p>
      )}
      {references.query.isSuccess &&
        referenceEmptyLines(
          (references.query.data ?? []).map((reference) => reference.kind)
        ).map((line) => (
          <p
            key={line}
            data-testid="reference-empty"
            className="font-caption-heading text-gray-9"
          >
            {line}
            <br />
            아래에서 붙이면 이 노트에서 계속 골라 볼 수 있어요
          </p>
        ))}
      <ul className="gap-inline-gap shell:grid-cols-3 grid">
        {(references.query.data ?? []).map((reference) => (
          <li
            key={reference.id}
            className="bg-gray-1 rounded-control-compact p-content-gap"
          >
            <b className="font-body2-heading text-gray-12">
              {reference.kind === 'TEXTBOOK' || reference.kind === 'PRINT'
                ? `${reference.title} · ${reference.anchor ?? ''}`
                : reference.title}
            </b>
            <Button
              size="compact"
              variant="ghost"
              disabled={removing.pendingIds.has(reference.id)}
              onClick={() =>
                void removing.run(reference.id, () =>
                  references.remove.mutateAsync(reference.id)
                )
              }
            >
              빼기
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};
