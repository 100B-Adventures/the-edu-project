import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type TeacherLetter,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';

/**
 * FDD PF9·TD16: 선생님이 보낸 편지(GET /student/letters). 누르면 읽음 처리(PATCH …/read)한다.
 */
export const useTeacherLetters = () => {
  const [letters, setLetters] = useState<TeacherLetter[]>([]);
  // 응답 전에 다시 눌러도 읽음 요청은 한 번이다.
  const pending = useRef(new Set<number>());
  useEffect(() => {
    let active = true;
    void backendExtras.myLetters().then((page) => {
      if (!active) return;
      setLetters(page.items);
    });
    return () => {
      active = false;
    };
  }, []);

  const open = useCallback(
    async (id: number) => {
      const letter = letters.find((item) => item.id === id);
      if (!letter || letter.read || pending.current.has(id)) return;
      pending.current.add(id);
      try {
        if (await backendExtras.markLetterRead(id)) {
          setLetters((current) =>
            current.map((item) =>
              item.id === id ? { ...item, read: true } : item
            )
          );
        }
      } finally {
        pending.current.delete(id);
      }
    },
    [letters]
  );

  return { letters, open };
};
