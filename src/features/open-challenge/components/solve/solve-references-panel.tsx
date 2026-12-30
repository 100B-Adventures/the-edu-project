'use client';

import { useContext, useEffect, useRef, useState } from 'react';

import { REFERENCE_STICK_EVENT } from '@/features/edit-shell/model/head-actions';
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
  file?: File;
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
  onAttachPhoto,
}: {
  photos: PhotoItem[];
  onAttach?: (item: PageAttachment) => void;
  onAttachPhoto?: (file: File) => void;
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
    if (item.kind === 'image' && onAttachPhoto) {
      void (async () => {
        try {
          let file = item.file;
          if (!file) {
            // 목록의 <img> 가 받아 둔 캐시에는 CORS 헤더가 없다. 새로 받는다.
            const response = await fetch(item.thumb, { cache: 'reload' });
            if (!response.ok) throw new Error('이미지를 불러오지 못했어요.');
            const blob = await response.blob();
            file = new File([blob], `${item.title || '참고 사진'}.jpg`, {
              type: blob.type || 'image/jpeg',
            });
          }
          onAttachPhoto(file);
        } catch {
          showBottomToast('참고 사진을 불러오지 못했어요.');
        }
      })();
      return;
    }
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

  // 창 머리의 '페이지에 붙이기'는 지금 크게 보이는 자료를 붙인다.
  const stickRef = useRef(() => {});
  stickRef.current = () => {
    if (current) stick(current);
    else showBottomToast('붙일 자료를 먼저 골라 주세요');
  };
  useEffect(() => {
    const onStick = () => stickRef.current();
    window.addEventListener(REFERENCE_STICK_EVENT, onStick);
    return () => window.removeEventListener(REFERENCE_STICK_EVENT, onStick);
  }, []);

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
      file,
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
        // 시안 .rsrc: 탭 셋은 한 줄. 390 시트에서도 꺾이지 않게 글자와 안쪽 여백을 줄인다.
        className="flex gap-1 overflow-x-auto"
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
              'rounded-pill font-caption-heading min-h-touch-min shrink-0 cursor-pointer px-2.5 whitespace-nowrap',
              source === key
                ? 'bg-text-main border-text-main text-white'
                : 'border-line-line2 text-text-main bg-white'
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
        // 시안 solve.html .rview: 16:9 어두운 칸 위에 영상이면 재생 표시, 아래에 제목과 두 단추를 그림 위에 얹는다
        <div
          data-testid="ref-viewer"
          className="rounded-card bg-gray-12 relative aspect-video flex-none overflow-hidden"
        >
          {current.thumb && (
            // 외부 영상 썸네일·임시 주소라 next/image 최적화 대상이 아니다
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.thumb}
              alt={current.title}
              className="block size-full object-cover"
            />
          )}
          {current.kind === 'video' && (
            <span className="absolute top-[44%] left-1/2 grid size-13 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white">
              <Play
                size={24}
                fill="currentColor"
                aria-hidden
              />
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-linear-to-b from-transparent to-black/80 pt-5.5 pr-2.5 pb-2 pl-3 text-white">
            <b className="font-body2-heading min-w-0 flex-1 truncate">
              {current.title}
            </b>
            <Button
              type="button"
              variant="unstyled"
              size="none"
              data-testid="ref-stick"
              onClick={() => stick(current)}
              className="font-caption-heading min-h-touch-min rounded-lg border-transparent bg-white/16 px-2.5 text-white"
            >
              페이지에 붙이기
            </Button>
            <Button
              type="button"
              variant="unstyled"
              size="none"
              data-testid="ref-big"
              onClick={() => setBigOpen(true)}
              className="font-caption-heading min-h-touch-min rounded-lg border-transparent bg-white/16 px-2.5 text-white"
            >
              크게 보기
            </Button>
          </div>
        </div>
      )}
      {list.length > 0 ? (
        // 시안 solve.html .rgrid: 2열 격자, 칸마다 16:10 썸네일 · 종류 표시 · 아래 제목과 보조 줄
        <ul
          aria-label="참고 자료 목록"
          className="grid grid-cols-2 gap-x-2.5 gap-y-3"
        >
          {list.map((item) => {
            const on = item.id === current?.id;
            return (
              <li
                key={item.id}
                data-testid="ref-item"
                data-on={on ? 'true' : 'false'}
                className="group relative flex min-w-0 flex-col gap-1 text-left"
              >
                <Button
                  type="button"
                  variant="unstyled"
                  size="none"
                  aria-label={`${item.title} 보기`}
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    'bg-gray-3 relative block aspect-[16/10] w-full overflow-hidden rounded-xl border-2 p-0',
                    on ? 'border-orange-9' : 'border-transparent'
                  )}
                >
                  {item.thumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumb}
                      alt=""
                      className="block size-full object-cover"
                    />
                  )}
                  <span className="text-text-main absolute top-1.5 left-1.5 rounded-md bg-white px-1.5 py-px text-xs font-extrabold">
                    {item.kind === 'video' ? '영상' : '사진'}
                  </span>
                </Button>
                <span className="flex min-w-0 flex-col">
                  <b className="font-body2-heading truncate">{item.title}</b>
                  <small className="font-caption-normal text-gray-9 truncate">
                    {item.sub}
                  </small>
                </span>
                <span
                  className={cn(
                    'absolute top-1.5 right-1.5 flex gap-1 transition-opacity duration-150',
                    on
                      ? 'opacity-100'
                      : 'opacity-100 group-hover:opacity-100 [@media(hover:hover)_and_(min-width:1024px)]:opacity-0'
                  )}
                >
                  <Button
                    type="button"
                    variant="unstyled"
                    size="none"
                    aria-label={`${item.title} 페이지에 붙이기`}
                    title="페이지에 붙이기"
                    onClick={() => stick(item)}
                    className="text-gray-9 min-h-touch-min min-w-touch-min grid cursor-pointer place-items-center rounded-lg border-transparent bg-white/95 shadow-sm"
                  >
                    <Download
                      size={16}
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
                      className="text-system-warning min-h-touch-min min-w-touch-min grid cursor-pointer place-items-center rounded-lg border-transparent bg-white/95 shadow-sm"
                    >
                      <X
                        size={16}
                        aria-hidden
                      />
                    </Button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p
          data-testid="ref-empty"
          className="font-body2-heading text-gray-9 rounded-card border-gray-5 border border-dashed p-4 text-center"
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
