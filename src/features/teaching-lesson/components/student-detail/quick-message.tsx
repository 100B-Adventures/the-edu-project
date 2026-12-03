'use client';

import { useRef, useState } from 'react';

import { messageText } from '@/entities/shell';
import {
  useSendMessageMutation,
  useSentMessagesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { Button, showBottomToast } from '@/shared/components/ui';
import { createId } from '@/shared/lib/create-id';

/** 시안 t-student.html:146,160 빠른 문구. 누르면 입력칸을 채우고 보내지는 않는다(FDD TS5). */
const QUICK_PHRASES = ['잘하고 있어', '내일 같이 보자', '질문 답했어'] as const;

export type Attachment = {
  type: 'NOTE_PAGE' | 'STUCK';
  id: string;
  label: string;
};

const CUSTOM_MAX = 300;

type QuickMessageProps = {
  studentId: number;
  roomId: number;
  /** 입력칸 안내문에 쓰는 학생 이름(시안 "서연에게 피드백이나 응원을 남겨요"). */
  studentName?: string;
  attachments?: Attachment[];
  onRemoveAttachment?: (attachment: Attachment) => void;
  onSent?: () => void;
};

/** 빠른 피드백. 빠른 문구는 입력칸을 채우고, 보내기는 따로 누른다. 입력이 비면 보내기가 막힌다(서버도 400). */
export const QuickMessage = ({
  studentId,
  roomId,
  studentName,
  attachments = [],
  onRemoveAttachment,
  onSent,
}: QuickMessageProps) => {
  const [custom, setCustom] = useState('');
  const sentQuery = useSentMessagesQuery(studentId, roomId);
  const send = useSendMessageMutation(studentId);
  const sent = sentQuery.data ?? [];
  const trimmed = custom.trim();
  const idempotencyKey = useRef<string | null>(null);
  if (idempotencyKey.current === null) {
    idempotencyKey.current = `message-${createId()}`;
  }

  const submit = (templateCode: string, body?: string) =>
    send.mutate(
      {
        input: {
          roomId,
          templateCode,
          body: body ?? null,
          ...(attachments.length > 0
            ? {
                attachments: attachments.map(({ type, id }) => ({ type, id })),
              }
            : {}),
        },
        idempotencyKey: idempotencyKey.current!,
      },
      {
        onSuccess: () => {
          idempotencyKey.current = `message-${createId()}`;
          setCustom('');
          onSent?.();
          showBottomToast('피드백을 보냈어요');
        },
        onError: () =>
          showBottomToast('보내지 못했어요. 잠시 뒤에 다시 해 주세요'),
      }
    );

  return (
    <>
      {sent.length > 0 && (
        <div className="tstu mt-0">
          <section
            aria-label="보낸 피드백"
            className="tstu-empty-card"
          >
            <h2 className="font-body1-heading text-text-main mb-3">
              보낸 피드백
            </h2>
            <ul className="gap-inline-gap flex flex-col">
              {sent.slice(0, 5).map((message) => (
                <li
                  key={message.id}
                  className="font-body2-normal text-gray-10 text-single-line"
                >
                  {messageText(message)}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      {/* 시안 .cmp: 화면 아래 고정 막대. 붙임 칩, 입력칸, 빠른 문구 3개, 보내기가 한 줄(휴대폰은 위 한 줄 통째 + 아래 한 줄). */}
      <div
        className="tstu-cmp"
        role="region"
        aria-label="빠른 피드백"
      >
        <div className="tstu-cmp-inner border-line-line1 rounded-section shadow-popover border bg-white">
          {attachments.length > 0 && (
            <ul
              className="gap-content-gap flex flex-wrap"
              data-area="wide"
              data-testid="feedback-attachments"
            >
              {attachments.map((attachment) => (
                <li
                  key={`${attachment.type}-${attachment.id}`}
                  className="bg-orange-1 text-orange-11 font-caption-heading rounded-button gap-inline-gap inline-flex items-center px-2.5"
                >
                  <span>붙임 · {attachment.label}</span>
                  <Button
                    variant="unstyled"
                    type="button"
                    aria-label={`붙인 것 빼기 ${attachment.label}`}
                    className="min-h-touch-min min-w-touch-min"
                    onClick={() => onRemoveAttachment?.(attachment)}
                  >
                    ×
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <input
            data-area="wide"
            value={custom}
            maxLength={CUSTOM_MAX}
            onChange={(event) => setCustom(event.target.value)}
            placeholder={
              studentName
                ? `${studentName}에게 피드백이나 응원을 남겨요`
                : '피드백이나 응원을 남겨요'
            }
            aria-label="직접 쓰는 피드백"
            className="font-body1-normal text-text-main min-w-0 border-0 px-1.5 outline-none"
          />
          {QUICK_PHRASES.map((phrase) => (
            <Button
              key={phrase}
              data-area="quick"
              variant="outlined"
              size="chip"
              className="whitespace-nowrap"
              onClick={() => setCustom(phrase)}
            >
              {phrase}
            </Button>
          ))}
          <Button
            data-area="send"
            size="small"
            disabled={!trimmed || send.isPending}
            onClick={() => submit('CUSTOM', trimmed)}
          >
            보내기
          </Button>
        </div>
      </div>
    </>
  );
};
