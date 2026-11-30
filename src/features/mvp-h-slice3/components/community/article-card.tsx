import Link from 'next/link';

import type { ColumnListItem } from '@/entities/column';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { PUBLIC } from '@/shared/constants';

/** "글" 칩의 목록 카드(기존 동작 그대로). */
export const ArticleCard = ({ article }: { article: ColumnListItem }) => (
  <Card>
    <Card.Header>
      <div className="gap-content-gap flex flex-col">
        <div className="gap-inline-gap flex flex-wrap">
          <StatusBadge
            variant="default"
            label="글"
          />
          {article.tags.slice(0, 2).map((tag) => (
            <StatusBadge
              key={tag}
              variant="default"
              label={`#${tag}`}
            />
          ))}
        </div>
        <Card.Title>{article.title}</Card.Title>
        <Card.Description>
          {article.authorName ?? article.authorNickname ?? '오독공'} · 조회{' '}
          {article.viewCount}
        </Card.Description>
      </div>
    </Card.Header>
    <Card.Footer>
      <Button
        asChild
        variant="secondary"
      >
        <Link href={PUBLIC.COMMUNITY.COLUMN.DETAIL(article.id)}>글 읽기</Link>
      </Button>
    </Card.Footer>
  </Card>
);
