'use client';

import { useContext, useEffect, useRef, useState } from 'react';

import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { isAllowedReferenceUrl } from '@/features/unit-note/components/note-write/reference-drawer';
import { Button, Dialog, showBottomToast } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { Download, Play, X } from 'lucide-react';

import { useTeacherMaterials } from '../../hooks/use-teacher-materials';
import type { PageAttachment } from './page-attachments';

type SourceKey = 'teacher' | 'link' | 'image';

type RefItem = {
  id: string;
  kind: 'video' | 'image';
  title: string;
  sub: string;
  thumb: string;
  href?: string;
};

type PhotoItem = { key: string | number; url: string; name: string };

const LINKS_KEY = 'odk.solve.reflinks.v1';

const youtubeId = (value: string): string | null => {
  try {
    const url = new URL(value);
    if (url.hostname === 'youtu.be') return url.pathname.slice(1) || null;
    return url.searchParams.get('v') ?? url.pathname.split('/').pop() ?? null;
  } catch {
    return null;
  }
};

const readLinks = (): RefItem[] => {
  try {
    const saved = window.localStorage.getItem(LINKS_KEY);
    return saved ? (JSON.parse(saved) as RefItem[]) : [];
  } catch {
    return [];
  }
};

const SOURCE_LABEL: Record<SourceKey, string> = {
  teacher: '교무실 자료',
  link: '내 유튜브 링크',
  image: '내 이미지',
};

/**
 * 시안 solve.html:669~676·828~846 참고자료 창(A091·A092).
 * 탭(교무실 자료 · 내 유튜브 링크 · 내 이미지)마다 목록이 바뀌고, 하나를 고르면 위에 크게 보이며,
 * 페이지에 붙이기 · 지우기(내 자료만) · 크게 보기가 있다. 맨 아래에서 링크를 붙이거나 사진을 올린다.
 * 교무실 자료는 GET /api/student/teacher-materials(승인된 방의 수업노트에 선생님이 붙인 판서 사진·영상 링크)로 채운다.
 * 페이지에 붙이기는 onAttach 가 있으면 풀이 페이지 위에 붙이고, 없으면 이 창을 오른쪽 칸에 붙인다.
 */
export const SolveReferencesPanel = ({
  photos,
  onAttach,
}: {
  photos: PhotoItem[];
  onAttach?: (item: PageAttachment) => void;
}) => {
  const teacherQuery = useTeacherMaterials();
  const shell = useContext(EditShellActionsContext);
  const [source, setSource] = useState<SourceKey>('teacher');
  const [links, setLinks] = useState<RefItem[]>([]);
  const [uploaded, setUploaded] = useState<RefItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [bigOpen, setBigOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setLinks(readLinks()), []);

  const persistLinks = (next: RefItem[]) => {
    setLinks(next);
    try {
      window.localStorage.setItem(LINKS_KEY, JSON.stringify(next));
    } catch {
      // 저장이 막혀도 이 창을 닫기 전까지는 목록이 보인다.
    }
  };

  const photoItems: RefItem[] = photos.map((photo) => ({
    id: `photo-${photo.key}`,
    kind: 'image',
    title: '종이 풀이 사진',
    sub: `내 이미지 · ${photo.name}`,
    thumb: photo.url,
  }));
  const teacherItems: RefItem[] = (teacherQuery.data ?? []).map((item) => {
    const video = item.kind === 'video' ? youtubeId(item.href ?? '') : null;
    return {
      id: item.id,
      kind: item.kind,
      title: item.title,
      sub: item.sub,
      thumb:
        item.thumb ??
        (video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : ''),
      href: item.href ?? undefined,
    };
  });
  const lists: Record<SourceKey, RefItem[]> = {
    teacher: teacherItems,
    link: links,
    image: [...uploaded, ...photoItems],
  };
  const list = lists[source];
  const current = list.find((item) => item.id === selectedId) ?? list[0];
  const mine = source !== 'teacher';

  const stick = (item: RefItem | undefined) => {
    if (!item) return;
    if (!onAttach) {
      shell?.dockPanel('references');
      return;
    }
    onAttach({
      id: item.id,
      title: item.title,
      kind: item.kind,
      thumb: item.thumb,
      href: item.href,
    });
  };

  const addLink = () => {
    const value = linkValue.trim();
    if (!isAllowedReferenceUrl(value)) {
      showBottomToast('유튜브 주소(https://youtu.be/…)를 붙여 주세요.');
      return;
    }
    const id = youtubeId(value);
    const item: RefItem = {
      id: `link-${Date.now()}`,
      kind: 'video',
      title: id ? `유튜브 ${id}` : '유튜브 영상',
      sub: `내 링크 · ${value.replace(/^https?:\/\//, '')}`,
      thumb: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '',
      href: value,
    };
    persistLinks([item, ...links]);
    setSource('link');
    setSelectedId(item.id);
    setLinkValue('');
    setLinkOpen(false);
    showBottomToast('내 유튜브 링크에 넣었어요 · 다음에도 여기서 골라요');
  };

  const addPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const item: RefItem = {
      id: `img-${Date.now()}`,
      kind: 'image',
      title: file.name,
      sub: '내 이미지 · 방금',
      thumb: URL.createObjectURL(file),
    };
    setUploaded((prev) => [item, ...prev]);
    setSource('image');
    setSelectedId(item.id);
    showBottomToast('내 이미지에 넣었어요');
  };

  const remove = (item: RefItem) => {
    if (item.id.startsWith('link-')) {
      persistLinks(links.filter((link) => link.id !== item.id));
    } else {
      setUploaded((prev) => prev.filter((image) => image.id !== item.id));
    }
    showBottomToast(`${item.title} 지웠어요`);
  };

  return (
    <section
      aria-label="참고자료"
      data-testid="solve-references"
      className="gap-content-gap flex flex-col"
    >
      <div
        role="tablist"
        aria-label="참고자료 종류"
        className="gap-inline-gap flex flex-wrap"
      >
        {(['teacher', 'link', 'image'] as const).map((key) => (
          <Button
            key={key}
            type="button"
            variant="unstyled"
            size="none"
            role="tab"
            aria-selected={source === key}
            data-testid={`ref-tab-${key}`}
            onClick={() => {
              setSource(key);
              setSelectedId(null);
            }}
            className={cn(
              'rounded-pill font-body2-heading min-h-touch-min cursor-pointer border-transparent px-3',
              source === key
                ? 'bg-orange-1 text-orange-10'
                : 'text-gray-9 bg-white'
            )}
          >
            {SOURCE_LABEL[key]}
            {lists[key].length > 0 && (
              <small className="ml-1">{lists[key].length}</small>
            )}
          </Button>
        ))}
      </div>
      {current && (
        <div
          data-testid="ref-viewer"
          className="border-line-line1 bg-gray-1 relative overflow-hidden rounded-xl border"
        >
          {current.thumb ? (
            // 외부 영상 썸네일·임시 주소라 next/image 최적화 대상이 아니다
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.thumb}
              alt={current.title}
              className="max-h-56 w-full object-contain"
            />
          ) : (
            <div className="h-32" />
          )}
          {current.kind === 'video' && (
            <span className="absolute inset-0 grid place-items-center">
              <Play
                size={36}
                className="text-white drop-shadow"
                aria-hidden
              />
            </span>
          )}
          <div className="flex items-center gap-2 bg-white/95 px-3 py-2">
            <b className="font-body2-heading min-w-0 flex-1 truncate">
              {current.title}
            </b>
            <Button
              type="button"
              variant="outlined"
              size="compact"
              data-testid="ref-stick"
              onClick={() => stick(current)}
            >
              페이지에 붙이기
            </Button>
            <Button
              type="button"
              variant="outlined"
              size="compact"
              data-testid="ref-big"
              onClick={() => setBigOpen(true)}
            >
              크게 보기
            </Button>
          </div>
        </div>
      )}
      {list.length > 0 ? (
        <ul
          aria-label="참고 자료 목록"
          className="gap-inline-gap flex flex-col"
        >
          {list.map((item) => (
            <li
              key={item.id}
              data-testid="ref-item"
              className={cn(
                'border-line-line1 flex items-center gap-2 rounded-xl border bg-white p-2',
                item.id === current?.id && 'border-orange-9'
              )}
            >
              <Button
                type="button"
                variant="unstyled"
                size="none"
                aria-label={`${item.title} 보기`}
                onClick={() => setSelectedId(item.id)}
                className="min-w-0 flex-1 cursor-pointer justify-start gap-2 rounded-none border-transparent text-left whitespace-normal"
              >
                {item.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.thumb}
                    alt=""
                    className="size-12 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="bg-gray-2 size-12 shrink-0 rounded-lg" />
                )}
                <span className="min-w-0">
                  <b className="font-body2-heading block truncate">
                    {item.title}
                  </b>
                  <small className="font-caption-normal text-gray-9 block truncate">
                    {item.sub}
                  </small>
                </span>
              </Button>
              <Button
                type="button"
                variant="unstyled"
                size="none"
                aria-label={`${item.title} 페이지에 붙이기`}
                title="페이지에 붙이기"
                onClick={() => stick(item)}
                className="text-gray-9 min-h-touch-min min-w-touch-min grid cursor-pointer place-items-center border-transparent"
              >
                <Download
                  size={18}
                  aria-hidden
                />
              </Button>
              {mine && (
                <Button
                  type="button"
                  variant="unstyled"
                  size="none"
                  aria-label={`${item.title} 지우기`}
                  title="지우기"
                  data-testid={`ref-del-${item.id}`}
                  onClick={() => remove(item)}
                  className="text-gray-9 min-h-touch-min min-w-touch-min grid cursor-pointer place-items-center border-transparent"
                >
                  <X
                    size={18}
                    aria-hidden
                  />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p
          data-testid="ref-empty"
          className="font-body2-normal text-gray-9"
        >
          {source === 'teacher'
            ? teacherQuery.isPending
              ? '교무실 자료를 불러오는 중이에요'
              : teacherQuery.isError
                ? '교무실 자료를 불러오지 못했어요. 창을 닫았다 다시 열어 주세요'
                : '교무실에서 올린 자료가 아직 없어요'
            : source === 'link'
              ? '아직 붙인 유튜브 링크가 없어요'
              : '아직 올린 사진이 없어요'}
          {source !== 'teacher' && (
            <>
              <br />
              아래에서 붙이면 이 노트에서 계속 골라 볼 수 있어요
            </>
          )}
        </p>
      )}
      {linkOpen && (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            addLink();
          }}
        >
          <input
            data-testid="ref-link-input"
            aria-label="유튜브 링크"
            value={linkValue}
            onChange={(event) => setLinkValue(event.target.value)}
            placeholder="https://youtu.be/…"
            className="border-line-line2 font-body2-normal min-h-touch-min min-w-0 flex-1 rounded-xl border px-3"
          />
          <Button
            type="submit"
            data-testid="ref-link-submit"
          >
            붙이기
          </Button>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outlined"
          data-testid="ref-add-link"
          onClick={() => {
            setSource('link');
            setSelectedId(null);
            setLinkOpen(true);
          }}
        >
          유튜브 링크 붙이기
        </Button>
        <Button
          type="button"
          variant="outlined"
          data-testid="ref-add-photo"
          onClick={() => fileRef.current?.click()}
        >
          내 사진 올리기
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          data-testid="ref-photo-input"
          onChange={addPhoto}
        />
      </div>
      <Dialog
        isOpen={bigOpen}
        onOpenChange={setBigOpen}
      >
        <Dialog.Content className="gap-3 p-4">
          <Dialog.Header>
            <Dialog.Title>{current?.title ?? '참고자료'}</Dialog.Title>
            <Dialog.Description className="sr-only">
              참고자료를 크게 봅니다
            </Dialog.Description>
          </Dialog.Header>
          {current?.thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.thumb}
              alt={current.title}
              className="max-h-[70vh] w-full object-contain"
            />
          )}
          {current?.href && (
            <a
              href={current.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-orange-10 font-body2-heading underline"
            >
              영상 열기
            </a>
          )}
          <Button
            type="button"
            variant="outlined"
            onClick={() => setBigOpen(false)}
          >
            닫기
          </Button>
        </Dialog.Content>
      </Dialog>
    </section>
  );
};
