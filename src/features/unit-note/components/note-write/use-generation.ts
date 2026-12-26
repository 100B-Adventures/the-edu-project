import { useEffect, useRef } from 'react';

/** 사진 되살리기 같은 늦게 끝나는 일이 다른 노트로 넘어간 뒤의 화면을 건드리지 않게 하는 세대 번호. */
export const useGeneration = (key: string) => {
  const ref = useRef(0);
  useEffect(() => {
    ref.current += 1;
    return () => {
      ref.current += 1;
    };
  }, [key]);
  return ref;
};
