'use client';

import { useRef, useState } from 'react';

import { useSendMessageMutation } from '@/features/app-shell/hooks/use-shell-queries';
import { Button, showBottomToast } from '@/shared/components/ui';
import { createId } from '@/shared/lib/create-id';

/** 시안 t-student.html:146,160 빠른 문구. 누르면 입력칸을 채우고 보내지는 않는다(FDD TS5). */
const QUICK_PHRASES = [
  {
    label: '잘하고 있어',
    text: '오늘 개념노트 정의 정리 좋았어요. 잘하고 있어!',
  },
  {
    label: '내일 같이 보자',
    text: '7번 외분점, 내일 같이 그림부터 다시 보자.',
  },
  { label: '질문 답했어', text: '질문 답 남겼어요. 확인하고 핀 고쳐 줘요.' },
] as const;

/** 서버의 붙임 이름 길이 제한(ShellDto.AttachmentRequest.label). */
const LABEL_MAX = 200;
/** 두 칸짜리 글자(이모지)를 반으로 자르지 않는다. */
const clipLabel = (label: string) =>
  label.length > LABEL_MAX
    ? label.slice(0, LABEL_MAX).replace(/[\uD800-\uDBFF]$/, '')
    : label;

export type Attachment = {
  type: 'NOTE_PAGE' | 'SOLUTION_NOTE' | 'STUCK';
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
  onSent?: (sent: { text: string; attached: string[] }) => void;
};

/** 빠른 피드백. 빠른 문구는 입력칸을 채우고, 보내기는 따로 누른다. 입력이 비면 보내지 않고 '남길 말을 써 주세요' 를 알린다(시안 t-student.html:162, 서버도 400). */
export const QuickMessage = ({
  studentId,
  roomId,
  studentName,
  attachments = [],
  onRemoveAttachment,
  onSent,
}: QuickMessageProps) => {
  const [custom, setCustom] = useState('');
  const send = useSendMessageMutation(studentId);
  const trimmed = custom.trim();
  const idempotencyKey = useRef<string | null>(null);
  if (idempotencyKey.current === null) {
    idempotencyKey.current = `message-${createId()}`;
  }

  const submit = (templateCode: string, body?: string) => {
    const attached = attachments.map((item) => item.label);
    send.mutate(
      {
        input: {
          roomId,
          templateCode,
          body: body ?? null,
          ...(attachments.length > 0
            ? {
                attachments: attachments.map(({ type, id, label }) =>
                  type === 'STUCK'
                    ? { type, id, label: clipLabel(label) }
                    : { type, id }
                ),
              }
            : {}),
        },
        idempotencyKey: idempotencyKey.current!,
      },
      {
        onSuccess: () => {
          idempotencyKey.current = `message-${createId()}`;
          setCustom('');
          onSent?.({ text: body ?? '', attached });
          showBottomToast(
            studentName
              ? `${studentName}에게 보냈어요 · 알림이 갔어요`
              : '피드백을 보냈어요',
            { plain: true, aboveTabBar: true }
          );
        },
        onError: () =>
          showBottomToast('보내지 못했어요. 잠시 뒤에 다시 해 주세요'),
      }
    );
  };

  return (
    <>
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
                  <span>붙임: {attachment.label}</span>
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
              key={phrase.label}
              data-area="quick"
              variant="outlined"
              size="compact"
              className="rounded-button whitespace-nowrap"
              onClick={() => setCustom(phrase.text)}
            >
              {phrase.label}
            </Button>
          ))}
          <Button
            data-area="send"
            size="small"
            disabled={send.isPending}
            onClick={() => {
              if (!trimmed) {
                showBottomToast('남길 말을 써 주세요');
                return;
              }
              submit('CUSTOM', trimmed);
            }}
          >
            보내기
          </Button>
        </div>
      </div>
    </>
  );
};
