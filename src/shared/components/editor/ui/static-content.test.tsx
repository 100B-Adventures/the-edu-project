import { renderToStaticMarkup } from 'react-dom/server';

import {
  StaticContent,
  safeUrl,
} from '@/shared/components/editor/ui/static-content';
import { describe, expect, it } from 'vitest';

const text = (value: string, href?: string) => ({
  type: 'text',
  text: value,
  marks: href ? [{ type: 'link', attrs: { href } }] : undefined,
});

describe('GEO-03 서버 본문 글자', () => {
  it('문단·제목·목록의 글자를 낸다', () => {
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          type: 'doc',
          content: [
            {
              type: 'heading',
              attrs: { level: 2 },
              content: [text('소제목')],
            },
            { type: 'paragraph', content: [text('본문 문장')] },
          ],
        }}
      />
    );
    expect(html).toBe('<h2>소제목</h2><p>본문 문장</p>');
  });

  it('원시 HTML 은 글자로, 위험한 주소는 뺀다', () => {
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                text('<script>alert(1)</script>'),
                text('누르기', 'javascript:alert(1)'),
              ],
            },
            { type: 'image', attrs: { src: 'data:text/html,x' } },
          ],
        }}
      />
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('<img');
  });

  it('주소는 정규화해 http·https·mailto 와 같은 출처 경로만 남긴다', () => {
    expect(safeUrl('https://hongong.today/a')).toBe('https://hongong.today/a');
    expect(safeUrl('mailto:support@hongong.today')).toBe(
      'mailto:support@hongong.today'
    );
    expect(safeUrl('/community/column?page=2')).toBe(
      '/community/column?page=2'
    );
    for (const blocked of [
      '//other.example',
      '/\\other.example',
      '/\t/other.example',
      '/.//other.example',
      'java\tscript:alert(1)',
      'data:text/html,x',
      'relative/path',
      'https:relative',
    ])
      expect(safeUrl(blocked)).toBeUndefined();
  });

  it('형태가 어긋난 본문은 오류 없이 읽을 수 있는 글자만 낸다', () => {
    for (const doc of [null, 'text', { content: 'x' }, { content: {} }])
      expect(renderToStaticMarkup(<StaticContent doc={doc} />)).toBe('');
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          content: [
            null,
            { type: 'paragraph', content: { text: 'x' } },
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: { a: 1 } },
                { type: 'text', text: '남는 글', marks: { type: 'bold' } },
                { type: 'text', text: ' 끝', marks: [null] },
              ],
            },
          ],
        }}
      />
    );
    expect(html).toBe('<p></p><p>남는 글 끝</p>');
  });
});
