'use client';

import { useState } from 'react';

import Link from 'next/link';

import {
  type LessonRequestResult,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { Button } from '@/shared/components/ui/button';

/** 보낸 뒤·이미 보낸 뒤·로그인 필요·실패 각각 사용자에게 보이는 문구(3.1.9 lesson-teacher.html 대기·late). */
export const lessonRequestNotice = (
  result: LessonRequestResult | null
): string | null => {
  switch (result) {
    case 'SENT':
      return '신청을 보냈어요 · 선생님이 확인하면 알려 드려요';
    case 'ALREADY_PENDING':
      return '이미 보낸 신청이 있어요 · 선생님이 확인 중이에요. 신청 내용은 그대로 보관돼요';
    case 'LOGIN':
      return '로그인하면 신청서를 보낼 수 있어요';
    case 'FAILED':
      return '신청을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요';
    default:
      return null;
  }
};

/**
 * 1:1 수업 신청서(3.1.9 lesson-teacher.html sheetC: 메시지 + 희망 시간 + 보내기).
 * 선생님 확인 전까지는 "승인 대기"로 보인다. 수락·거절 API 는 아직 없다.
 */
export const LessonRequestPanel = () => {
  const [message, setMessage] = useState('');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LessonRequestResult | null>(null);
  const notice = lessonRequestNotice(result);
  const waiting = result === 'SENT' || result === 'ALREADY_PENDING';

  const send = async () => {
    setBusy(true);
    const teacherId = await backendExtras.mentorTeacherId();
    setResult(
      teacherId === null
        ? 'FAILED'
        : await backendExtras.sendLessonRequest({
            teacherId,
            message: message.trim(),
            preferredTime: time.trim() || undefined,
          })
    );
    setBusy(false);
  };

  return (
    <section
      aria-label="1:1 수업 신청"
      data-testid="lesson-request-panel"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-headline2-heading text-text-main">1:1 수업 신청</h2>
      {waiting ? (
        <p
          role="status"
          data-testid="lesson-request-waiting"
          className="font-body2-heading text-text-main"
        >
          승인 대기 · {notice}
        </p>
      ) : (
        <>
          <textarea
            aria-label="신청 내용"
            maxLength={500}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="학년과 지금 어려운 부분을 적어 주세요"
            className="border-line-line2 rounded-control-compact min-h-24 border p-3"
          />
          <input
            aria-label="희망 시간"
            maxLength={100}
            value={time}
            onChange={(event) => setTime(event.target.value)}
            placeholder="희망 수업 시간 (예: 평일 저녁)"
            className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
          />
          <Button
            type="button"
            disabled={busy || message.trim() === ''}
            onClick={() => void send()}
          >
            신청서 보내기
          </Button>
          {notice && (
            <p
              role="status"
              className="font-caption-heading text-system-warning"
            >
              {notice}{' '}
              {result === 'LOGIN' && (
                <Link
                  href={'/login'}
                  className="underline"
                >
                  로그인
                </Link>
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
};
