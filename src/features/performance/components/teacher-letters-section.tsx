'use client';

import { useEffect, useState } from 'react';

import {
  type TeacherLetter,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { Button } from '@/shared/components/ui/button';

/**
 * FDD PF9·TD16: 선생님이 보낸 편지(GET /student/letters). 누르면 읽음 처리(PATCH …/read)하고 안 읽은 수가 줄어든다.
 * 편지가 없거나 API 가 없으면 칸을 그리지 않는다.
 */
export const TeacherLettersSection = () => {
  const [letters, setLetters] = useState<TeacherLetter[]>([]);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    void backendExtras.myLetters().then((page) => {
      if (!active) return;
      setLetters(page.items);
      setUnread(page.totalUnread);
    });
    return () => {
      active = false;
    };
  }, []);
  if (letters.length === 0) return null;

  const open = async (letter: TeacherLetter) => {
    if (letter.read) return;
    if (await backendExtras.markLetterRead(letter.id)) {
      setLetters((current) =>
        current.map((item) =>
          item.id === letter.id ? { ...item, read: true } : item
        )
      );
      setUnread((count) => Math.max(0, count - 1));
    }
  };

  return (
    <section
      aria-label="선생님 편지"
      data-testid="teacher-letters"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-body1-heading text-text-main">
        선생님 편지
        {unread > 0 && (
          <span
            data-testid="teacher-letters-unread"
            className="bg-orange-10 font-caption-heading ml-2 inline-flex min-w-6 items-center justify-center rounded-full px-2 text-white"
          >
            {unread}
          </span>
        )}
      </h2>
      <ul className="gap-inline-gap flex flex-col">
        {letters.map((letter) => (
          <li key={letter.id}>
            <Button
              type="button"
              variant="unstyled"
              size="none"
              onClick={() => void open(letter)}
              aria-label={`${letter.teacherName || '선생님'} 편지${letter.read ? '' : ' · 안 읽음'}`}
              className="min-h-touch-min w-full text-left"
            >
              <b className="font-body2-heading text-text-main">
                {letter.teacherName || '선생님'}
                {!letter.read && (
                  <i className="bg-orange-10 ml-2 inline-block size-2 animate-pulse rounded-full" />
                )}
              </b>
              <p className="font-body2-normal text-gray-9 line-clamp-3">
                {letter.body}
              </p>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};
