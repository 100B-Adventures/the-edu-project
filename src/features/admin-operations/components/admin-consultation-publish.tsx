'use client';

import { useState } from 'react';

import { type AdminConsultationCase } from '@/entities/admin-operations';
import { Input, Textarea } from '@/shared/components/ui';
import { Button as UnstyledButton } from '@/shared/components/ui/button';

import { useConsultationPublish } from '../hooks/use-admin-operations';

/**
 * D-149: 신청자가 공개에 동의했고 답이 끝난 건만 이름·학교를 가린 공개 글로 올린다.
 * 올리기 전에 가린 고민과 제목을 보고 고칠 수 있다. 공개 중인 글은 여기서 내린다.
 */
export const AdminConsultationPublish = ({
  item,
}: {
  item: AdminConsultationCase;
}) => {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const { preview, publish, unpublish } = useConsultationPublish(
    item.caseId,
    open
  );
  const answered = item.status === 'ANSWERED';

  return (
    <section
      className="border-gray-3 mb-3 rounded-xl border bg-white p-4"
      data-testid="admin-consultation-publish"
    >
      <h2 className="mb-2 text-sm font-extrabold">공개 글</h2>
      {item.published ? (
        <>
          <p className="text-gray-10 text-ui-choice mb-3">
            지금 공개 글로 올라가 있습니다. 내리면 답변 완료 상태로 돌아가고
            좋아요·댓글 기록은 남습니다.
          </p>
          <UnstyledButton
            variant="unstyled"
            size="none"
            type="button"
            className="border-gray-3 min-h-11 w-full rounded-lg border px-3 text-xs font-extrabold"
            disabled={unpublish.isPending}
            onClick={() => unpublish.mutate()}
          >
            공개 글 내리기
          </UnstyledButton>
        </>
      ) : !item.consentPublish ? (
        <p className="text-gray-8 text-ui-choice">
          신청자가 공개에 동의하지 않아 올릴 수 없습니다. 비공개로만 답합니다.
        </p>
      ) : !answered ? (
        <p className="text-gray-8 text-ui-choice">
          신청자가 공개에 동의했습니다. 답변을 완료하면 이름·학교를 가려 공개
          글로 올릴 수 있습니다.
        </p>
      ) : !open ? (
        <UnstyledButton
          variant="unstyled"
          size="none"
          type="button"
          className="border-orange-11 bg-orange-10 min-h-11 w-full rounded-lg border px-3 text-xs font-extrabold text-white"
          onClick={() => setOpen(true)}
        >
          공개 글로 올리기
        </UnstyledButton>
      ) : (
        <div className="flex flex-col gap-2">
          {preview.isLoading && (
            <p className="text-gray-8 text-xs">가린 글을 만드는 중</p>
          )}
          {preview.data && (
            <>
              <label
                htmlFor="consult-publish-title"
                className="text-gray-8 text-ui-compact font-extrabold"
              >
                공개 제목
              </label>
              <Input
                id="consult-publish-title"
                value={title || preview.data.title}
                maxLength={200}
                onChange={(event) => setTitle(event.target.value)}
              />
              <label
                htmlFor="consult-publish-question"
                className="text-gray-8 text-ui-compact font-extrabold"
              >
                가린 고민 (이름·학교·학원·연락처는 자동으로 지웠어요. 남은 것이
                있으면 직접 지우세요)
              </label>
              <Textarea
                id="consult-publish-question"
                className="min-h-30 px-3 py-2 text-xs"
                value={question || preview.data.maskedQuestion}
                maxLength={1000}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <div className="flex gap-2">
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  className="border-orange-11 bg-orange-10 min-h-11 flex-1 rounded-lg border px-3 text-xs font-extrabold text-white disabled:opacity-50"
                  disabled={publish.isPending}
                  onClick={() =>
                    publish.mutate(
                      {
                        title: title || preview.data.title,
                        maskedQuestion: question || preview.data.maskedQuestion,
                      },
                      { onSuccess: () => setOpen(false) }
                    )
                  }
                >
                  이대로 올리기
                </UnstyledButton>
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  className="border-gray-3 min-h-11 rounded-lg border px-3 text-xs font-extrabold"
                  onClick={() => setOpen(false)}
                >
                  닫기
                </UnstyledButton>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
