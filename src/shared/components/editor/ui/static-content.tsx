// 서버 HTML 에 본문 글자를 내는 읽기용 그림(GEO-03). 편집기 문서(JSON)만 읽고 모르는 노드는 글자만 남긴다.
// 남이 쓴 글이라 원시 HTML 을 넣지 않는다. 글자는 React 가 이스케이프하고 주소는 아래 목록만 통과시킨다.
import { Fragment, type ReactNode } from 'react';

import Image from 'next/image';

type DocNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type?: string; attrs?: Record<string, unknown> }[];
  content?: DocNode[];
};

export const safeUrl = (value: unknown): string | undefined =>
  typeof value === 'string' && /^(https?:\/\/|mailto:|\/(?!\/))/i.test(value)
    ? value
    : undefined;

const BLOCK_TAGS = {
  paragraph: 'p',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  blockquote: 'blockquote',
  codeBlock: 'pre',
  table: 'table',
  tableRow: 'tr',
  tableCell: 'td',
  tableHeader: 'th',
} as const;

const renderText = (node: DocNode): ReactNode =>
  (node.marks ?? []).reduce<ReactNode>((child, mark) => {
    if (mark.type === 'bold') return <strong>{child}</strong>;
    if (mark.type === 'italic') return <em>{child}</em>;
    const href = mark.type === 'link' ? safeUrl(mark.attrs?.href) : undefined;
    return href ? (
      <a
        href={href}
        rel="noopener noreferrer nofollow"
      >
        {child}
      </a>
    ) : (
      child
    );
  }, node.text);

const renderNode = (node: DocNode, key: number): ReactNode => {
  if (node.type === 'text')
    return <Fragment key={key}>{renderText(node)}</Fragment>;
  const children = node.content?.map(renderNode);
  if (node.type === 'heading') {
    const Tag =
      node.attrs?.level === 1 || node.attrs?.level === 2 ? 'h2' : 'h3';
    return <Tag key={key}>{children}</Tag>;
  }
  if (node.type === 'hardBreak') return <br key={key} />;
  if (node.type === 'image') {
    const src = safeUrl(node.attrs?.src);
    const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt : '';
    // 편집기가 뜨면 바로 바뀌는 자리라 변환 없이 원본을 낸다. 크기는 본문 폭에 맞춘다.
    return src ? (
      <Image
        key={key}
        src={src}
        alt={alt}
        width={0}
        height={0}
        unoptimized
        className="h-auto w-full"
      />
    ) : null;
  }
  const Tag = BLOCK_TAGS[node.type as keyof typeof BLOCK_TAGS];
  return Tag ? (
    <Tag key={key}>{children}</Tag>
  ) : (
    <Fragment key={key}>{children}</Fragment>
  );
};

export function StaticContent({ doc }: { doc: unknown }) {
  return <>{(doc as DocNode | undefined)?.content?.map(renderNode)}</>;
}
