import type { UnitNoteLibrary } from '@/entities/unit-note';
import { serializeInkDocument } from '@/shared/components/drawing';

import { type AddWhere, canAdd, insertPosition } from './page-ops';

const PAPER = { w: 1200, h: 1600 };

/** `atEnd` 는 쪽은 붙었는데 자리 옮기기만 실패해 맨 끝에 남은 것이다. */
export type AddedPage = { position: number; atEnd: boolean; pageId?: number };

export const addedPageText = ({ position, atEnd }: AddedPage) =>
  atEnd ? '맨 끝에 넣었어요' : `${position}쪽을 새로 넣었어요`;

/** 빈 쪽 한 장을 `where` 자리에 넣는다. 노트 상세와 노트 쓰기가 같이 쓴다. 50쪽이 다 찼으면 넣지 않고 null. */
export const insertBlankPage = async ({
  count,
  where,
  at,
  upload,
  append,
  move,
}: {
  /** 넣기 전 쪽 수. */
  count: number;
  where: AddWhere;
  /** 기준 쪽(0부터). */
  at: number;
  upload: (input: {
    strokes: [];
    photos: [];
    paper: typeof PAPER;
    urls: undefined;
    blank: true;
  }) => Promise<{ mediaId: string }>;
  append: (input: {
    pages: Array<{
      source: 'PEN';
      mediaId: string;
      cover: boolean;
      handwriting: string;
    }>;
  }) => Promise<UnitNoteLibrary>;
  move: (pageId: number, position: number) => Promise<unknown>;
}): Promise<AddedPage | null> => {
  if (!canAdd(count)) return null;
  const position = insertPosition(where, at, count);
  const uploaded = await upload({
    strokes: [],
    photos: [],
    paper: PAPER,
    urls: undefined,
    blank: true,
  });
  const library = await append({
    pages: [
      {
        source: 'PEN',
        mediaId: uploaded.mediaId,
        cover: false,
        handwriting: serializeInkDocument({
          text: '',
          strokes: [],
          photos: [],
          paper: PAPER,
        }),
      },
    ],
  });
  const created = library.detail?.pages.at(-1);
  if (created && position <= count) {
    try {
      await move(created.pageId, position);
    } catch {
      return { position: count + 1, atEnd: true, pageId: created.pageId };
    }
  }
  return { position, atEnd: false, pageId: created?.pageId };
};
