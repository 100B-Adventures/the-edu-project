'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** 서버가 403 으로 거절했는지(권한 없음). 그 밖의 실패와 문구를 나누려고 쓴다. */
export const isForbiddenError = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status ===
  403;

type ResourceState<T> = {
  /** 이 값들을 만든 조회. 지금 조회와 다르면 아직 답이 없는 것으로 본다. */
  load: () => Promise<T>;
  data: T | null;
  loading: boolean;
  error: boolean;
  forbidden: boolean;
};

/** 마지막으로 보낸 요청의 결과만 화면에 둔다. 늦게 끝난 옛 요청은 버린다. */
export const useSlice3Resource = <T>(load: () => Promise<T>) => {
  const [state, setState] = useState<ResourceState<T>>({
    load,
    data: null,
    loading: true,
    error: false,
    forbidden: false,
  });
  const latestRequest = useRef(0);
  const activeLoad = useRef<(() => Promise<T>) | null>(null);

  const reload = useCallback(async () => {
    // 조회가 바뀌었거나 화면이 사라진 뒤에 불린 옛 reload 는 아무것도 하지 않는다.
    if (activeLoad.current !== load) return;
    const request = ++latestRequest.current;
    setState((previous) => ({
      load,
      data: previous.load === load ? previous.data : null,
      loading: true,
      error: false,
      forbidden: false,
    }));
    try {
      const data = await load();
      if (request !== latestRequest.current) return;
      setState({
        load,
        data,
        loading: false,
        error: false,
        forbidden: false,
      });
    } catch (caught) {
      if (request !== latestRequest.current) return;
      setState((previous) => ({
        ...previous,
        loading: false,
        error: true,
        forbidden: isForbiddenError(caught),
      }));
    }
  }, [load]);

  useEffect(() => {
    activeLoad.current = load;
    void reload();
    return () => {
      activeLoad.current = null;
      latestRequest.current += 1;
    };
  }, [load, reload]);

  const current = state.load === load;
  return {
    data: current ? state.data : null,
    loading: current ? state.loading : true,
    error: current && state.error,
    forbidden: current && state.forbidden,
    reload,
  };
};
