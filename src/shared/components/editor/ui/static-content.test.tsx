import { renderToStaticMarkup } from 'react-dom/server';

import { StaticContent } from '@/shared/components/editor/ui/static-content';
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
});
