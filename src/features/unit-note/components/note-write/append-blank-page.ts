import { type UnitNoteLibrary, repository } from '@/entities/unit-note';
import { canAdd, insertPosition } from '@/features/unit-note/lib/page-ops';
import type { AddWhere } from '@/features/unit-note/lib/page-ops';
import { serializeInkDocument } from '@/shared/components/drawing';

const PAPER = { w: 1200, h: 1600 };

/** 노트 쓰기에서 저장한 뒤 빈 쪽 한 장을 그 자리에 넣고 1부터 센 자리를 돌려준다. 50쪽이 다 찼으면 넣지 않고 null. */
export const appendBlankPage = async ({
  nodeId,
  pages,
  savedPageId,
  where,
  at,
  upload,
  append,
}: {
  nodeId: number;
  /** 저장이 끝난 뒤의 쪽 목록. */
  pages: Array<{ pageId: number }>;
  savedPageId: number;
  where: AddWhere;
  /** 쪽 목록의 어느 쪽 앞·뒤인지(0부터). 없으면 방금 저장한 쪽. */
  at?: number;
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
}): Promise<number | null> => {
  const count = pages.length;
  if (count > 0 && !canAdd(count)) return null;
  const saved = pages.findIndex((page) => page.pageId === savedPageId);
  const position = insertPosition(
    where,
    at ?? (saved < 0 ? count - 1 : saved),
    count
  );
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
  if (created && position <= count)
    await repository.updatePage(nodeId, created.pageId, { position });
  return position;
};
