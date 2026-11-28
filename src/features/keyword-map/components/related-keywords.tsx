'use client';

import Link from 'next/link';

import type { RelatedKeyword } from '@/entities/keyword-map';

import { useRelatedKeywordsQuery } from '../hooks/use-keyword-map';

export const RelatedKeywordLinks = ({
  keywords,
}: {
  keywords: RelatedKeyword[];
}) => {
  if (keywords.length === 0) return null;

  return (
    <section
      className="border-line-line1 rounded-card p-card-pad min-w-0 border bg-white"
      aria-labelledby="related-keywords-title"
    >
      <h2
        id="related-keywords-title"
        className="font-body2-heading text-text-main"
      >
        이 노트와 이어진 개념
      </h2>
      <ul className="gap-inline-gap mt-content-gap flex flex-wrap">
        {keywords.slice(0, 3).map((keyword) => (
          <li key={keyword.id}>
            <Link
              href={`/learning/keyword-map?keyword=${keyword.id}`}
              className="focus-ring border-orange-4 bg-orange-1 text-orange-11 rounded-pill min-h-control-md px-button-chip-x font-body2-heading inline-flex items-center border"
            >
              {keyword.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export const RelatedKeywords = ({ pageId }: { pageId: number }) => {
  const query = useRelatedKeywordsQuery(pageId);
  if (!query.data || query.isError) return null;
  return <RelatedKeywordLinks keywords={query.data} />;
};
