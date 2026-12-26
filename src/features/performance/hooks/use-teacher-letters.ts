import { useCallback, useEffect, useState } from 'react';

import {
  type TeacherLetter,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';

/**
 * FDD PF9·TD16: 선생님이 보낸 편지(GET /student/letters). 누르면 읽음 처리(PATCH …/read)하고 안 읽은 수가 줄어든다.
 */
export const useTeacherLetters = () => {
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

  const open = useCallback(
    async (id: number) => {
      const letter = letters.find((item) => item.id === id);
      if (!letter || letter.read) return;
      if (await backendExtras.markLetterRead(id)) {
        setLetters((current) =>
          current.map((item) =>
            item.id === id ? { ...item, read: true } : item
          )
        );
        setUnread((count) => Math.max(0, count - 1));
      }
    },
    [letters]
  );

  return { letters, unread, open };
};
