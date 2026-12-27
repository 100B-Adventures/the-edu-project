'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { Send } from 'lucide-react';

import { useGuestCoachMessageMutation } from '../../hooks/use-open-challenge';
import { GuestAiSendNotice } from './ai-send-notice';
import { MarkdownMessage } from './markdown-message';

export const GuestCoachPanel = ({
  openingMessage,
  onMessageSent,
}: {
  openingMessage: string;
  onMessageSent?: () => void;
}) => {
  const mutation = useGuestCoachMessageMutation();
  const [input, setInput] = useState('');
  const [remainingCount, setRemainingCount] = useState(3);
  const [messages, setMessages] = useState<
    Array<{ role: 'ai' | 'user'; text: string }>
  >([{ role: 'ai', text: openingMessage }]);

  const send = async () => {
    const message = input.trim();
    if (!message || remainingCount <= 0 || mutation.isPending) return;
    setInput('');
    setMessages((current) => [...current, { role: 'user', text: message }]);
    try {
      const result = await mutation.mutateAsync({
        message,
      });
      setMessages((current) => [
        ...current,
        { role: 'ai', text: result.reply },
      ]);
      setRemainingCount(result.remainingCount);
      onMessageSent?.();
    } catch {
      setRemainingCount(0);
    }
  };

  return (
    <div className="border-line-line1 flex h-full min-h-90 flex-col rounded-xl border bg-white">
      <div className="border-line-line1 flex items-center justify-between border-b px-4 py-3">
        <span className="font-body1-heading text-text-main">AI 코치</span>
        <span className="text-orange-10 text-xs font-bold">
          남은 대화 {remainingCount}회
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={cn(
              'max-w-[86%] rounded-xl px-3 py-2 text-sm',
              message.role === 'ai'
                ? 'bg-orange-1 text-text-main self-start'
                : 'bg-gray-1 text-text-main self-end'
            )}
          >
            <MarkdownMessage content={message.text} />
          </div>
        ))}
        {remainingCount === 0 && (
          <div className="border-line-line1 rounded-xl border p-3 text-center">
            <p className="text-text-main text-sm font-bold">
              가입 없이 받는 코칭은 여기까지예요
            </p>
            <p className="text-text-sub1 mt-1 text-xs">
              가입하면 방금 풀이와 대화를 이어갈 수 있어요.
            </p>
          </div>
        )}
      </div>
      <GuestAiSendNotice />
      <div className="flex gap-2 px-3 pt-2 pb-3">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && send()}
          disabled={remainingCount === 0}
          placeholder="막힌 지점을 말해 주세요"
          className="border-line-line2 min-w-0 flex-1 rounded-lg border px-3 text-sm outline-none"
        />
        <Button
          size="xsmall"
          onClick={send}
          disabled={!input.trim() || remainingCount === 0 || mutation.isPending}
          aria-label="코치에게 보내기"
        >
          <Send size={15} />
        </Button>
      </div>
    </div>
  );
};
