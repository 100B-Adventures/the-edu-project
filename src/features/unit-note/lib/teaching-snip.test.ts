import { parseInkDocument } from '@/shared/components/drawing';
import { describe, expect, it } from 'vitest';

import { teachingSnipPage } from './teaching-snip';

describe('선생님 자료 담기', () => {
  it('학생이 만든 것이 없는 빈 필기 문서를 함께 보내 EXP 대상에서 뺀다', () => {
    const page = teachingSnipPage('media-1');
    expect(page).toMatchObject({ source: 'UPLOAD', mediaId: 'media-1' });
    const doc = parseInkDocument(page.handwriting);
    expect(doc).toMatchObject({ text: '', strokes: [], photos: [] });
  });
});
