'use client';

import { useRef, useState } from 'react';

import { messageText } from '@/entities/shell';
import {
  useSendMessageMutation,
  useSentMessagesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { Button, Textarea, showBottomToast } from '@/shared/components/ui';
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
  attachments?: Attachment[];
  onRemoveAttachment?: (attachment: Attachment) => void;
  onSent?: () => void;
};

/** 빠른 피드백. 빠른 문구는 입력칸을 채우고, 보내기는 따로 누른다. 입력이 비면 보내기가 막힌다(서버도 400). */
export const QuickMessage = ({
  studentId,
  roomId,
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
    <section
      aria-label="빠른 피드백"
      className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
    >
      <h2 className="font-body2-heading text-text-main">빠른 피드백</h2>
      <div className="gap-content-gap flex flex-wrap">
        {QUICK_PHRASES.map((phrase) => (
          <Button
            key={phrase}
            variant="outlined"
            size="chip"
            onClick={() => setCustom(phrase)}
          >
            {phrase}
          </Button>
        ))}
      </div>
      {attachments.length > 0 && (
        <ul
          className="gap-content-gap flex flex-wrap"
          data-testid="feedback-attachments"
        >
          {attachments.map((attachment) => (
            <li
              key={`${attachment.type}-${attachment.id}`}
              className="border-orange-3 bg-orange-1 text-orange-11 font-caption-heading rounded-pill gap-inline-gap inline-flex items-center border px-3"
            >
              <span>붙임 · {attachment.label}</span>
              <Button
                variant="unstyled"
                type="button"
                aria-label={`붙임 빼기 ${attachment.label}`}
                className="min-h-touch-min min-w-touch-min"
                onClick={() => onRemoveAttachment?.(attachment)}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Textarea
        value={custom}
        maxLength={CUSTOM_MAX}
        onChange={(event) => setCustom(event.target.value)}
        placeholder="직접 쓰기"
        aria-label="직접 쓰는 피드백"
      />
      <Button
        size="small"
        disabled={!trimmed || send.isPending}
        onClick={() => submit('CUSTOM', trimmed)}
      >
        보내기
      </Button>
      {sent.length > 0 && (
        <div className="gap-inline-gap flex flex-col">
          <p className="font-caption-heading text-orange-11">피드백 보냄</p>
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
        </div>
      )}
    </section>
  );
};
