'use client';

import { useEffect, useState } from 'react';

const read = () =>
  typeof window === 'undefined'
    ? { height: 844, wide: false }
    : { height: window.innerHeight, wide: window.innerWidth >= 1024 };

/**
 * 노트 쓰기 종이(필기 칸) 높이. 화면 크기를 따라간다.
 * - 전체 화면: 머리 줄·도구 막대 자리(150)만 빼고 화면 높이를 다 쓴다(12-19 C13).
 * - 1024 이상: 종이가 화면 아래 끝을 넘어 이어진다(시안 note-view.html .paper 는 내용 높이, 화면 밖으로 스크롤). 디자인 QA 12-21 note.write.
 * - 1023 이하: 머리·아래 막대 자리(260)를 빼고 900 까지.
 */
export const useNotePadHeight = (full: boolean) => {
  const [size, setSize] = useState(read);
  useEffect(() => {
    const apply = () => setSize(read());
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);
  if (full) return Math.max(420, size.height - 150);
  if (size.wide) return Math.max(420, size.height - 100);
  return Math.min(900, Math.max(420, size.height - 260));
};
