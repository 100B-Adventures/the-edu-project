'use client';

import { Button as UnstyledButton } from '@/shared/components/ui/button';

import { useConsultationReports } from '../hooks/use-admin-operations';

const reasonLabel: Record<string, string> = {
  ABUSE: '욕설·비난',
  PRIVACY: '개인정보',
  SPAM: '광고·홍보',
  OTHER: '그 밖',
};

const when = (value: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));

/** D-149 공개 상담 글·댓글 신고함. 확인하면 처리 완료로 넘기고, 글은 위에서 내리고 댓글은 글 화면에서 숨긴다. */
export const AdminConsultationReports = () => {
  const { reports, resolve } = useConsultationReports();
  const items = reports.data ?? [];
  return (
    <section
      className="border-gray-3 mt-4 rounded-xl border bg-white p-4"
      data-testid="admin-consultation-reports"
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-extrabold">공개 글 신고</h2>
        <span className="text-gray-8 text-xs">
          확인 전 {items.length}건
        </span>
      </div>
      {reports.isError ? (
        <p className="text-gray-8 text-xs">신고를 불러오지 못했습니다.</p>
      ) : items.length === 0 ? (
        <p className="text-gray-8 text-xs">확인할 신고가 없습니다.</p>
      ) : (
        <ul className="divide-gray-1 divide-y">
          {items.map((report) => (
            <li
              key={report.id}
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <span className="min-w-0 flex-1 text-xs">
                <b className="text-gray-12">
                  {report.targetType === 'CASE' ? '글' : '댓글'} 신고 ·{' '}
                  {reasonLabel[report.reason] ?? report.reason}
                </b>
                <br />
                <a
                  className="text-orange-11 underline"
                  href={`/consult/${report.caseId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  공개 글 {report.caseId}
                  {report.commentId ? ` · 댓글 ${report.commentId}` : ''} 열기
                </a>{' '}
                · {when(report.regDate)}
                {report.detail ? (
                  <>
                    <br />
                    <span className="text-gray-8">{report.detail}</span>
                  </>
                ) : null}
              </span>
              <UnstyledButton
                variant="unstyled"
                size="none"
                type="button"
                className="border-gray-3 min-h-11 rounded-lg border px-3 text-xs font-extrabold whitespace-nowrap"
                disabled={resolve.isPending}
                onClick={() => resolve.mutate(report.id)}
              >
                확인했어요
              </UnstyledButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
