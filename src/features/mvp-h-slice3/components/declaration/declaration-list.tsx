'use client';

import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { cn } from '@/shared/lib';
import { isAxiosError } from 'axios';
import { AlertTriangle, FileText } from 'lucide-react';

import { slice3Repository } from '../../api/slice3.repository';
import { useSlice3Resource } from '../../hooks/use-slice3-resource';
import type { DeclarationKind, FeedItem } from '../../model/types';
import { Slice3Status } from '../slice3-layout';
import { declarationKindLabel } from './declaration-kinds';
import { DeclarationLoginSheet } from './declaration-login-sheet';

type KindFilter = 'ALL' | 'EXEC' | 'WRITTEN';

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

/** 신고 사유(시안 declare.html: 사유를 고르면 운영팀이 봐요). 서버는 50자 이하 글자를 받는다. */
export const REPORT_REASONS = [
  { id: 'PERSONAL_INFO', label: '이름·학교가 보여요' },
  { id: 'INAPPROPRIATE', label: '부적절한 글이에요' },
  { id: 'SPAM', label: '광고·도배예요' },
] as const;

export const DeclarationCard = ({
  item,
  onJoin,
  signedIn = true,
}: {
  item: FeedItem;
  onJoin: (kind?: DeclarationKind | null) => void;
  /** false 면 응원·신고를 누를 때 요청 없이 로그인 시트가 뜬다(AC-71j). */
  signedIn?: boolean;
}) => {
  const [reported, setReported] = useState<
    'idle' | 'choosing' | 'done' | 'failed' | 'own'
  >('idle');
  const [sheet, setSheet] = useState(false);
  const [cheers, setCheers] = useState(item.cheers);
  const [cheered, setCheered] = useState(false);
  const { headline, body } = splitPreview(item.preview);
  const label = declarationKindLabel(item.declarationKind);
  const meta = ['익명', item.gradeLabel, monthDay(item.publishedAt)]
    .filter(Boolean)
    .join(' · ');
  // FDD DC2(3.1.9 declare.html 응원 버튼): 누르면 응원 수가 오르고, 이미 보냈거나 로그인이 없으면 올리지 않는다.
  const cheer = async () => {
    if (!signedIn) return setSheet(true);
    if (cheered) return;
    try {
      await slice3Repository.cheerDeclaration(item.id);
      setCheers((value) => value + 1);
      setCheered(true);
    } catch {
      setCheered(false);
    }
  };
  const openReport = () => {
    if (!signedIn) return setSheet(true);
    setReported((value) => (value === 'choosing' ? 'idle' : 'choosing'));
  };
  const report = async (reason: string) => {
    try {
      await slice3Repository.reportContent('DECLARATION', item.id, reason);
      setReported('done');
    } catch (caught) {
      // 내 글이거나 이미 내려간 글이면 서버가 404 를 준다. 다시 눌러도 같으니 이유를 알려 준다.
      setReported(
        isAxiosError(caught) && caught.response?.status === 404
          ? 'own'
          : 'failed'
      );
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
          onClick={() =>
            signedIn ? onJoin(item.declarationKind) : setSheet(true)
          }
        >
          나도 다짐하기
        </Button>
        <Button
          variant="ghost"
          size="chip"
          className="text-gray-9 ml-auto"
          aria-expanded={reported === 'choosing'}
          onClick={openReport}
          disabled={reported === 'done'}
        >
          {reported === 'done' ? '신고했어요' : '신고'}
        </Button>
      </div>
      {reported === 'choosing' && (
        <div
          role="group"
          aria-label="신고 사유"
          data-testid="declare-report-reasons"
          className="gap-content-gap flex flex-col"
        >
          <p className="font-caption-heading text-gray-9">
            신고 사유를 고르면 운영팀이 봐요
          </p>
          <div className="gap-inline-gap flex flex-wrap">
            {REPORT_REASONS.map((reason) => (
              <Button
                key={reason.id}
                variant="outlined"
                size="chip"
                onClick={() => void report(reason.id)}
              >
                {reason.label}
              </Button>
            ))}
          </div>
        </div>
      )}
      {reported !== 'idle' && reported !== 'choosing' && (
        <p
          role="status"
          className="font-caption-normal text-gray-9"
        >
          {reported === 'done'
            ? '신고 사유를 운영팀이 확인해요.'
            : reported === 'own'
              ? '내가 쓴 글이거나 이미 내려간 글은 신고할 수 없어요.'
              : '신고를 접수하지 못했어요. 잠시 뒤 다시 눌러 주세요.'}
        </p>
      )}
      <DeclarationLoginSheet
        open={sheet}
        onClose={() => setSheet(false)}
      />
    </article>
  );
};

export const DeclarationList = ({
  refreshKey,
  onJoin,
  signedIn = true,
}: {
  refreshKey: number;
  onJoin: (kind?: DeclarationKind | null) => void;
  signedIn?: boolean;
}) => {
  const [filter, setFilter] = useState<KindFilter>('ALL');
  const load = useCallback(() => slice3Repository.feed('DECLARATION'), []);
  const resource = useSlice3Resource(load);
  // 새로 올린 뒤에는 같은 조회를 다시 부른다. 그동안 보던 목록은 둔다.
  const { reload } = resource;
  useEffect(() => {
    if (refreshKey > 0) void reload();
  }, [refreshKey, reload]);
  const items = resource.data ?? [];
  // 목록 필터는 시안 3칩(전체 · 회고·다짐 · 실행 기록). 각오·계획은 전체에서만 보인다. 4종은 쓰기 칸(composer)에 그대로 있다.
  // '실행 기록'(3.1.9 declare 필터)은 공개 목록 응답에 실행 기록 값이 없어 항상 빈 상태다. 값을 지어내지 않는다.
  const shown =
    filter === 'ALL'
      ? items
      : filter === 'EXEC'
        ? []
        : items.filter(
            (item) =>
              item.declarationKind === 'RETRO' ||
              item.declarationKind === 'PLEDGE'
          );

  return (
    <div className="flex flex-col gap-5 pt-4">
      <header className="gap-content-gap flex flex-wrap items-baseline">
        <h1 className="text-odok-section text-text-main font-black tracking-tight">
          자기선언
        </h1>
        <small className="font-body2-heading text-gray-9">
          패드·종이 사진과 한 줄 다짐 · 익명
        </small>
      </header>
      <div
        role="group"
        aria-label="실전편 쪽"
        className="gap-inline-gap flex flex-wrap"
      >
        {[
          { id: 'ALL' as const, label: '전체' },
          { id: 'WRITTEN' as const, label: '회고·다짐' },
          { id: 'EXEC' as const, label: '실행 기록' },
        ].map((chip) => (
          <Button
            key={chip.id}
            variant="outlined"
            size="chip"
            // 시안 declare.html .flt button: 1024 이상 높이 36·14px(1023 이하는 누름 규칙 44)
            className={cn(
              'declare-filter-chip shell:h-9',
              filter === chip.id &&
                'border-text-main bg-text-main hover:bg-text-main text-white'
            )}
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
          className={cn('grid grid-cols-1 gap-4 md:grid-cols-2')}
          data-testid="declare-cards"
        >
          {shown.map((item) => (
            <DeclarationCard
              key={item.id}
              item={item}
              onJoin={onJoin}
              signedIn={signedIn}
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
