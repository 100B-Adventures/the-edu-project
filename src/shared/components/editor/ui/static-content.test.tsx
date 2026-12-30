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
    // 빈 줄은 편집기와 같은 높이를 갖게 <br> 을 둔다.
    expect(html).toBe(
      '<p><br class="ProseMirror-trailingBreak"/></p><p>남는 글 끝</p>'
    );
  });

  const image = (attrs: Record<string, unknown>) =>
    renderToStaticMarkup(
      <StaticContent
        doc={{
          content: [
            { type: 'image', attrs: { src: 'https://a.example/i', ...attrs } },
          ],
        }}
      />
    );

  it('지정한 폭과 정렬을 편집기처럼 낸다', () => {
    const html = image({ width: 306, align: 'right' });
    expect(html).toContain('justify-end');
    expect(html).toContain('width:306px');
    expect(image({ width: 306, align: 'left' })).toContain('justify-start');
    expect(image({})).toContain('justify-center');
    expect(image({})).toContain('width:auto');
  });

  it.each(['306', -10, 0, Number.NaN, Number.POSITIVE_INFINITY, null])(
    '폭 %s 는 쓰지 않는다',
    (width) => {
      expect(image({ width })).toContain('width:auto');
      expect(image({ width })).not.toContain('px');
    }
  );

  it('모르는 정렬과 서식 값은 버린다', () => {
    expect(image({ align: 'right hidden' })).toContain('justify-center');
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          content: [
            {
              type: 'paragraph',
              attrs: { textAlign: 'url(x)' },
              content: [
                {
                  type: 'text',
                  text: '글',
                  marks: [
                    { type: 'highlight', attrs: { color: 'url(x)' } },
                    { type: 'textStyle', attrs: { fontSize: 'calc(9)' } },
                  ],
                },
              ],
            },
          ],
        }}
      />
    );
    expect(html).toBe('<p><mark><span>글</span></mark></p>');
  });

  it('목록·인용·구분선은 편집기와 같은 태그와 class 로 낸다', () => {
    const paragraph = { type: 'paragraph', content: [text('항목')] };
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          content: [
            {
              type: 'bulletList',
              content: [{ type: 'listItem', content: [paragraph] }],
            },
            { type: 'blockquote', content: [paragraph] },
            { type: 'horizontalRule' },
          ],
        }}
      />
    );
    expect(html).toBe(
      '<ul class="notion-bullet-list"><li class="notion-list-item"><p>항목</p></li></ul>' +
        '<blockquote class="notion-blockquote"><p>항목</p></blockquote>' +
        '<hr class="notion-divider"/>'
    );
  });

  it('본문 1단계 제목은 h1 이 아니라 같은 모양의 h2 로 낸다', () => {
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          content: [
            {
              type: 'heading',
              attrs: { level: 1 },
              content: [text('큰 제목')],
            },
          ],
        }}
      />
    );
    expect(html).not.toContain('<h1');
    expect(html).toBe('<h2 class="notion-h1">큰 제목</h2>');
  });

  it('링크는 편집기와 같은 target·rel 을 갖는다', () => {
    const html = renderToStaticMarkup(
      <StaticContent
        doc={{
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: '링크',
                  marks: [
                    { type: 'link', attrs: { href: 'https://a.example/' } },
                  ],
                },
              ],
            },
          ],
        }}
      />
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });
});
