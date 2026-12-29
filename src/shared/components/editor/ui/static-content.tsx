// 서버 HTML 에 본문 글자를 내는 읽기용 그림(GEO-03). 편집기 문서(JSON)만 읽고 모르는 노드는 글자만 남긴다.
// 남이 쓴 글이라 원시 HTML 을 넣지 않는다. 글자는 React 가 이스케이프하고 주소는 아래 목록만 통과시킨다.
import { Fragment, type ReactNode } from 'react';

import Image from 'next/image';

type DocNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Mark[];
  content?: DocNode[];
};

type Mark = { type?: string; attrs?: Record<string, unknown> };

const BASE_ORIGIN = 'https://relative.invalid';
const ABSOLUTE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

/** URL 파서로 정규화한 뒤 출처와 프로토콜을 확인한다. 같은 출처 경로는 '/' 로 시작하는 것만. */
export const safeUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  let url: URL;
  try {
    url = new URL(value, BASE_ORIGIN);
  } catch {
    return undefined;
  }
  if (value.startsWith('/')) {
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === BASE_ORIGIN && !path.startsWith('//')
      ? path
      : undefined;
  }
  return url.origin !== BASE_ORIGIN && ABSOLUTE_PROTOCOLS.includes(url.protocol)
    ? url.href
    : undefined;
};

/** 저장된 본문은 형태가 어긋날 수 있다. 객체만 노드로 본다. */
const nodesOf = <T,>(value: unknown): T[] =>
  Array.isArray(value)
    ? (value.filter((item) => item && typeof item === 'object') as T[])
    : [];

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
  nodesOf<Mark>(node.marks).reduce<ReactNode>(
    (child, mark) => {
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
    },
    typeof node.text === 'string' ? node.text : null
  );

const renderNode = (node: DocNode, key: number): ReactNode => {
  if (node.type === 'text')
    return <Fragment key={key}>{renderText(node)}</Fragment>;
  const children = nodesOf<DocNode>(node.content).map(renderNode);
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
  const content = (doc as DocNode | null | undefined)?.content;
  return <>{nodesOf<DocNode>(content).map(renderNode)}</>;
}
