import { useEffect } from 'react';

import type { DraftPhotoObject } from '@/features/unit-note/lib/ink-draft';
import type { Stroke } from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';

import type { DraftPhoto } from '../../lib/draft-photo';

export type SavedHandwriting = {
  text: string;
  strokes: Stroke[];
  /** 기기 초안을 쓸 때 보고 있던 서버 판 번호(옛 초안에는 없다). */
  base?: number;
  /** 기기 초안에만 담는다(서버 판에는 제목·사진이 없다). */
  title?: string;
  photo?: DraftPhoto | null;
  /** 서버 판에 실린 옛 종이 사진 한 장(data URL, 3.1.9 까지의 판). v2 판은 photos 로 읽는다. */
  paperPhoto?: string | null;
  /** 기기 초안에 담긴 사진 개체(PR-3, 화면에 바로 보일 그림 포함). */
  photos?: DraftPhotoObject[];
};

/** 서버에 저장된 판 JSON 을 읽는다. 형식이 다르면 빈 판으로 본다. */
export const parseSavedHandwriting = (
  raw: string | null | undefined
): SavedHandwriting | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SavedHandwriting>;
    return {
      text: typeof parsed.text === 'string' ? parsed.text : '',
      strokes: Array.isArray(parsed.strokes) ? parsed.strokes : [],
      title: typeof parsed.title === 'string' ? parsed.title : '',
      base: typeof parsed.base === 'number' ? parsed.base : undefined,
      photo:
        parsed.photo && typeof parsed.photo.dataUrl === 'string'
          ? parsed.photo
          : null,
      paperPhoto:
        typeof parsed.paperPhoto === 'string' ? parsed.paperPhoto : null,
      photos: Array.isArray(parsed.photos) ? parsed.photos : [],
    };
  } catch {
    return null;
  }
};

/** 저장 판이 있는데 해석하지 못하면 알린다. 빈 판으로 보고 덮어쓰지 않는다. */
export const useUnreadableSaved = (
  raw: string | null | undefined,
  parsed: SavedHandwriting | null
) => {
  const unreadable = Boolean(raw) && !parsed;
  useEffect(() => {
    if (unreadable)
      showBottomToast('저장한 노트를 해석하지 못해 지금은 고칠 수 없어요.');
  }, [unreadable]);
  return unreadable;
};

/** 올린 사진·선생님 쪽은 원본 그림을 필기 그림으로 바꾸지 않는다. */
export const keepsOriginalImage = (
  pages: ReadonlyArray<{ pageId: number; source?: string }> | undefined,
  pageId: number
) =>
  Boolean(
    pages?.some(
      (page) =>
        page.pageId === pageId &&
        (page.source === 'UPLOAD' || page.source === 'TEACHER')
    )
  );
