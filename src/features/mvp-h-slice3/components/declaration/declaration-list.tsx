'use client';

import { useCallback, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { cn } from '@/shared/lib';
import { AlertTriangle, FileText } from 'lucide-react';

import { slice3Repository } from '../../api/slice3.repository';
import { useSlice3Resource } from '../../hooks/use-slice3-resource';
import type { DeclarationKind, FeedItem } from '../../model/types';
import { Slice3Status } from '../slice3-layout';
import { DECLARATION_KINDS, declarationKindLabel } from './declaration-kinds';

type KindFilter = 'ALL' | 'EXEC' | DeclarationKind;

const monthDay = (iso?: string | null) => {
  if (!iso) return null;
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${Number(match[1])}/${Number(match[2])}` : null;
};

/** 공개 선언 한 줄(첫 줄)과 나머지 본문. 공개 목록은 가림 사본만 준다. */
const splitPreview = (preview: string) => {
  const [first, ...rest] = preview.trim().split(/\r?\n/);
  return { headline: first, body: rest.join(' ').trim() };
};

export const DeclarationCard = ({
  item,
  onJoin,
}: {
  item: FeedItem;
  onJoin: (kind?: DeclarationKind | null) => void;
}) => {
  const [reported, setReported] = useState<'idle' | 'done' | 'failed'>('idle');
  const [cheers, setCheers] = useState(item.cheers);
  const [cheered, setCheered] = useState(false);
  const { headline, body } = splitPreview(item.preview);
  const label = declarationKindLabel(item.declarationKind);
  const meta = ['익명', item.gradeLabel, monthDay(item.publishedAt)]
    .filter(Boolean)
    .join(' · ');
  // FDD DC2(3.1.9 declare.html 응원 버튼): 누르면 응원 수가 오르고, 이미 보냈거나 로그인이 없으면 올리지 않는다.
  const cheer = async () => {
    if (cheered) return;
    try {
      await slice3Repository.cheer(item.id);
      setCheers((value) => value + 1);
      setCheered(true);
    } catch {
      setCheered(false);
    }
  };
  const report = async () => {
    try {
      await slice3Repository.reportContent(
        'DECLARATION',
        item.id,
        'INAPPROPRIATE'
      );
      setReported('done');
    } catch {
      setReported('failed');
    }
  };
  return (
    <article
      className="border-line-line1 rounded-card p-card-pad gap-content-gap grid min-w-0 grid-cols-[minmax(0,1fr)] border bg-white [overflow-wrap:anywhere]"
      data-testid="declare-card"
    >
      <div className="font-caption-heading text-gray-9 gap-content-gap flex items-center">
        {label && (
          <StatusBadge
            variant="primary"
            label={label}
          />
        )}
        <span>{meta}</span>
      </div>
      <q className="font-headline2-heading text-text-main text-heading-wrap [quotes:none]">
        {headline}
      </q>
      {body && (
        <p className="font-body2-normal text-gray-9 text-three-lines">{body}</p>
      )}
      <div className="gap-content-gap flex flex-wrap items-center">
        <Button
          variant="outlined"
          size="chip"
          data-testid="declare-cheers"
          aria-pressed={cheered}
          aria-label={cheered ? '응원을 보냈어요' : '응원 보내기'}
          onClick={() => void cheer()}
        >
          응원 {cheers}
        </Button>
        <Button
          variant="outlined"
          size="chip"
          onClick={() => onJoin(item.declarationKind)}
        >
          나도 다짐하기
        </Button>
        <Button
          variant="ghost"
          size="chip"
          className="text-gray-9 ml-auto"
          onClick={() => void report()}
          disabled={reported === 'done'}
        >
          {reported === 'done' ? '신고했어요' : '신고'}
        </Button>
      </div>
      {reported !== 'idle' && (
        <p
          role="status"
          className="font-caption-normal text-gray-9"
        >
          {reported === 'done'
            ? '신고 사유를 운영팀이 확인해요.'
            : '신고를 접수하지 못했어요. 잠시 뒤 다시 눌러 주세요.'}
        </p>
      )}
    </article>
  );
};

export const DeclarationList = ({
  refreshKey,
  onJoin,
}: {
  refreshKey: number;
  onJoin: (kind?: DeclarationKind | null) => void;
}) => {
  const [filter, setFilter] = useState<KindFilter>('ALL');
  const load = useCallback(
    () =>
      slice3Repository
        .feed('DECLARATION')
        .then((items) => ({ items, refreshKey })),
    [refreshKey]
  );
  const resource = useSlice3Resource(load);
  const items = resource.data?.items ?? [];
  // '실행 기록'(3.1.9 declare 필터)은 공개 목록 응답에 실행 기록 값이 없어 항상 빈 상태다. 값을 지어내지 않는다.
  const shown =
    filter === 'ALL'
      ? items
      : filter === 'EXEC'
        ? []
        : items.filter((item) => item.declarationKind === filter);

  return (
    <div className="gap-section-gap flex flex-col">
      <header className="gap-content-gap flex flex-wrap items-baseline">
        <h1 className="font-display-2 text-text-main">자기선언</h1>
        <small className="font-body2-heading text-gray-9">
          실전편을 쓰고 AI 다면 평가까지 받은 다짐 · 익명
        </small>
      </header>
      <div
        role="group"
        aria-label="실전편 쪽"
        className="gap-inline-gap flex flex-wrap"
      >
        {[
          { id: 'ALL' as const, label: '전체' },
          ...DECLARATION_KINDS,
          { id: 'EXEC' as const, label: '실행 기록' },
        ].map((chip) => (
          <Button
            key={chip.id}
            variant={filter === chip.id ? 'primary' : 'outlined'}
            size="chip"
            aria-pressed={filter === chip.id}
            onClick={() => setFilter(chip.id)}
          >
            {chip.label}
          </Button>
        ))}
      </div>
      {resource.loading && !resource.data ? (
        <Slice3Status
          title="자기선언을 불러오는 중이에요"
          description="잠시만 기다려 주세요."
        />
      ) : resource.error ? (
        <EmptyState
          icon={
            <AlertTriangle
              aria-hidden
              className="size-8"
            />
          }
          title="자기선언을 불러오지 못했어요"
          description="잠시 뒤 다시 시도해 주세요."
          action={
            <Button onClick={() => void resource.reload()}>
              다시 불러오기
            </Button>
          }
        />
      ) : shown.length ? (
        <div
          className={cn(
            'gap-block-gap grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          )}
          data-testid="declare-cards"
        >
          {shown.map((item) => (
            <DeclarationCard
              key={item.id}
              item={item}
              onJoin={onJoin}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={
            <FileText
              aria-hidden
              className="size-8"
            />
          }
          title={
            filter === 'EXEC'
              ? '아직 올라온 실행 기록이 없어요'
              : '아직 올라온 다짐이 없어요'
          }
          description={
            filter === 'EXEC'
              ? '실행 기록은 아직 공개 목록에 연결되지 않았어요.'
              : '실전편 한 쪽을 쓰면 여기에 처음으로 올릴 수 있어요.'
          }
        />
      )}
    </div>
  );
};
