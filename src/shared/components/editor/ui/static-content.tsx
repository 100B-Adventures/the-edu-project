// 서버 HTML 에 본문 글자를 내는 읽기용 그림(GEO-03). 편집기 문서(JSON)만 읽고 모르는 노드는 글자만 남긴다.
// 남이 쓴 글이라 원시 HTML 을 넣지 않는다. 글자는 React 가 이스케이프하고 주소는 아래 목록만 통과시킨다.
import { type CSSProperties, Fragment, type ReactNode } from 'react';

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

// 태그와 class 는 편집기(extensions.ts)의 것과 같게 둔다. 다르면 편집기가 뜰 때 글이 밀린다.
const BLOCK_TAGS = {
  bulletList: ['ul', 'notion-bullet-list'],
  orderedList: ['ol', 'notion-ordered-list'],
  listItem: ['li', 'notion-list-item'],
  blockquote: ['blockquote', 'notion-blockquote'],
  table: ['table', undefined],
  tableRow: ['tr', undefined],
  tableCell: ['td', undefined],
  tableHeader: ['th', undefined],
} as const;

const PLAIN_MARKS = {
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
  code: 'code',
} as const;

/** 저장된 서식 값은 정해진 꼴만 받는다. */
const styleValue = (value: unknown, pattern: RegExp) =>
  typeof value === 'string' && pattern.test(value) ? value : undefined;

const COLOR =
  /^(#[\da-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%]+\)|var\(--[\w-]+\))$/i;
const LENGTH = /^\d+(\.\d+)?(px|em|rem|%|pt)?$/;
const FONT = /^[\w\s'",-]+$/;

const isAlign = (value: unknown): value is 'left' | 'center' | 'right' =>
  value === 'left' || value === 'center' || value === 'right';

const textAlignStyle = (value: unknown): CSSProperties | undefined =>
  isAlign(value) || value === 'justify'
    ? { textAlign: value as CSSProperties['textAlign'] }
    : undefined;

const renderMark = (child: ReactNode, { type, attrs }: Mark): ReactNode => {
  if (type === 'link') {
    const href = safeUrl(attrs?.href);
    return href ? (
      // target·rel 은 편집기 Link 확장의 기본값과 같다.
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="notion-link"
      >
        {child}
      </a>
    ) : (
      child
    );
  }
  if (type === 'highlight') {
    const color = styleValue(attrs?.color, COLOR);
    return (
      <mark style={color ? { backgroundColor: color } : undefined}>
        {child}
      </mark>
    );
  }
  if (type === 'textStyle')
    return (
      <span
        style={{
          color: styleValue(attrs?.color, COLOR),
          backgroundColor: styleValue(attrs?.backgroundColor, COLOR),
          fontSize: styleValue(attrs?.fontSize, LENGTH),
          lineHeight: styleValue(attrs?.lineHeight, LENGTH),
          fontFamily: styleValue(attrs?.fontFamily, FONT),
        }}
      >
        {child}
      </span>
    );
  const Tag = PLAIN_MARKS[type as keyof typeof PLAIN_MARKS];
  return Tag ? <Tag>{child}</Tag> : child;
};

const renderText = (node: DocNode): ReactNode =>
  nodesOf<Mark>(node.marks).reduceRight<ReactNode>(
    renderMark,
    typeof node.text === 'string' ? node.text : null
  );

/** 편집기의 그림 노드(resizable-image-node.tsx)와 같은 뼈대. 폭·정렬이 같아야 글이 밀리지 않는다. */
const renderImage = ({ attrs }: DocNode, key: number) => {
  const src = safeUrl(attrs?.src);
  if (!src) return null;
  const width =
    typeof attrs?.width === 'number' &&
    Number.isFinite(attrs.width) &&
    attrs.width > 0
      ? `${attrs.width}px`
      : 'auto';
  const justify = {
    left: 'justify-start',
    center: 'justify-center',
    right: 'justify-end',
  }[isAlign(attrs?.align) ? attrs.align : 'center'];
  return (
    <div
      key={key}
      className={`resizable-image-wrapper my-2 flex whitespace-normal ${justify}`}
    >
      <div
        className="relative inline-block"
        style={{ width }}
      >
        <div className="relative">
          {/* 변환 없이 원본을 낸다. 편집기가 같은 주소를 다시 쓴다. */}
          {/* 늦게 읽으면 글이 먼저 그려졌다가 밀린다. React 가 이 주소를 미리 읽게 eager 로 둔다. */}
          <Image
            loading="eager"
            src={src}
            alt={typeof attrs?.alt === 'string' ? attrs.alt : ''}
            width={0}
            height={0}
            unoptimized
            className="block h-auto max-w-full rounded-lg"
            style={{ width }}
          />
        </div>
      </div>
    </div>
  );
};

/** 편집기는 빈 줄과 줄바꿈으로 끝나는 줄에 <br> 을 하나 더 둔다. 없으면 그 줄의 높이가 0 이 된다. */
const lineChildren = (content: DocNode[]): ReactNode => (
  <>
    {content.map(renderNode)}
    {(content.length === 0 || content.at(-1)?.type === 'hardBreak') && (
      <br className="ProseMirror-trailingBreak" />
    )}
  </>
);

const renderNode = (node: DocNode, key: number): ReactNode => {
  if (node.type === 'text')
    return <Fragment key={key}>{renderText(node)}</Fragment>;
  if (node.type === 'hardBreak') return <br key={key} />;
  if (node.type === 'image') return renderImage(node, key);
  if (node.type === 'horizontalRule')
    return (
      <hr
        key={key}
        className="notion-divider"
      />
    );
  const content = nodesOf<DocNode>(node.content);
  if (node.type === 'paragraph' || node.type === 'heading') {
    // 페이지의 h1 은 칼럼 제목 하나다. 본문 1단계 제목은 h2 로 내고 모양만 h1 과 같게 둔다.
    const level = node.attrs?.level;
    const Tag =
      node.type === 'paragraph'
        ? 'p'
        : level === 1 || level === 2
          ? 'h2'
          : 'h3';
    return (
      <Tag
        key={key}
        className={
          node.type === 'heading' && level === 1 ? 'notion-h1' : undefined
        }
        style={textAlignStyle(node.attrs?.textAlign)}
      >
        {lineChildren(content)}
      </Tag>
    );
  }
  const children = content.map(renderNode);
  if (node.type === 'codeBlock')
    return (
      <pre
        key={key}
        className="notion-code-block"
      >
        <code>{children}</code>
      </pre>
    );
  if (node.type === 'taskList')
    return (
      <ul
        key={key}
        className="notion-task-list"
        data-type="taskList"
      >
        {children}
      </ul>
    );
  if (node.type === 'taskItem') {
    const checked = node.attrs?.checked === true;
    return (
      <li
        key={key}
        className="notion-task-item"
        data-checked={checked}
      >
        <label>
          <input
            type="checkbox"
            checked={checked}
            readOnly
          />
          <span />
        </label>
        <div>{children}</div>
      </li>
    );
  }
  const block = BLOCK_TAGS[node.type as keyof typeof BLOCK_TAGS];
  if (!block) return <Fragment key={key}>{children}</Fragment>;
  const [Tag, className] = block;
  const start = node.attrs?.start;
  return (
    <Tag
      key={key}
      className={className}
      {...(Tag === 'ol' && typeof start === 'number' && start !== 1
        ? { start }
        : {})}
    >
      {children}
    </Tag>
  );
};

export function StaticContent({ doc }: { doc: unknown }) {
  const content = (doc as DocNode | null | undefined)?.content;
  return <>{nodesOf<DocNode>(content).map(renderNode)}</>;
}
