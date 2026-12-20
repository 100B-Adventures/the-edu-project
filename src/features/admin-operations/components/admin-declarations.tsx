'use client';

import { PageLayout } from '@/layout';
import { Button as UnstyledButton } from '@/shared/components/ui/button';

import {
  useAdminPendingDeclarations,
  useReviewDeclaration,
} from '../hooks/use-admin-operations';

const KIND_LABEL: Record<string, string> = {
  RESOLVE: '다짐',
  RETRO: '돌아보기',
  PLEDGE: '약속',
  PLAN: '계획',
};

const dateText = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('ko-KR', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(value))
    : '기록 없음';

/**
 * 자기선언 공개 승인(PRD AC-87e). 운영 승인 전에는 본인만 보므로 여기서 승인해야 커뮤니티에 올라간다.
 * 가린 본문만 보이고 사진은 내려오지 않는다(공개에 안 나가므로).
 */
export const AdminDeclarations = () => {
  const query = useAdminPendingDeclarations();
  const review = useReviewDeclaration();
  const items = query.data ?? [];

  return (
    <PageLayout
      width="fluid"
      data-testid="admin-declarations"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-extrabold">자기선언 승인</h1>
        <span className="text-gray-8 text-xs">
          공개를 요청한 다짐 글을 확인해 커뮤니티에 올립니다. 사진은 공개되지
          않아 여기에도 보이지 않습니다.
        </span>
      </div>
      {query.isPending && (
        <section className="border-gray-3 text-gray-8 rounded-xl border bg-white p-10 text-center text-xs">
          승인 대기 글을 불러오는 중입니다.
        </section>
      )}
      {query.isError && (
        <section
          role="alert"
          className="border-red-3 bg-red-1 text-red-10 rounded-row border p-4 text-xs"
        >
          승인 대기 목록을 불러오지 못했어요.
        </section>
      )}
      {query.data && items.length === 0 && (
        <section
          data-testid="admin-declarations-empty"
          className="border-gray-3 rounded-row border border-dashed bg-white px-6 py-9.5 text-center"
        >
          <h2 className="text-sm font-extrabold">승인 대기 글이 없어요</h2>
        </section>
      )}
      {review.isError && (
        <p
          role="alert"
          data-testid="admin-declarations-error"
          className="border-red-3 bg-red-1 text-red-10 rounded-row mb-3 border p-3 text-xs"
        >
          처리하지 못했어요. 이미 처리된 글일 수 있어요. 목록을 다시 확인해
          주세요.
        </p>
      )}
      {items.length > 0 && (
        <ul className="gap-block-gap flex flex-col">
          {items.map((item) => (
            <li
              key={item.id}
              data-testid="admin-declaration-row"
              className="border-gray-3 gap-content-gap flex flex-col rounded-xl border bg-white p-4"
            >
              <div className="text-gray-8 flex flex-wrap gap-x-3 text-xs">
                <b className="text-gray-12">
                  {KIND_LABEL[item.kind] ?? item.kind}
                </b>
                <span className="tabular-nums">{dateText(item.createdAt)}</span>
                {item.showWeeklyLog && <span>이번 주 기록 함께 보임</span>}
              </div>
              <p className="text-gray-12 text-sm leading-7 whitespace-pre-wrap">
                {item.redactedPreview}
              </p>
              <div className="flex flex-wrap gap-2">
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  data-testid="admin-declaration-approve"
                  disabled={review.isPending}
                  className="border-orange-11 bg-orange-10 min-h-11 rounded-lg border px-4 text-xs font-extrabold whitespace-nowrap text-white disabled:opacity-50"
                  onClick={() =>
                    review.mutate({ id: item.id, action: 'approve' })
                  }
                >
                  승인
                </UnstyledButton>
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  data-testid="admin-declaration-reject"
                  disabled={review.isPending}
                  className="border-gray-3 min-h-11 rounded-lg border px-4 text-xs font-extrabold whitespace-nowrap disabled:opacity-50"
                  onClick={() =>
                    review.mutate({ id: item.id, action: 'reject' })
                  }
                >
                  반려
                </UnstyledButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
};
