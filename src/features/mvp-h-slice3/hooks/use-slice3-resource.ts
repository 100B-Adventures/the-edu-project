'use client';

import { useCallback, useEffect, useState } from 'react';

/** 서버가 403 으로 거절했는지(권한 없음). 그 밖의 실패와 문구를 나누려고 쓴다. */
export const isForbiddenError = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status ===
  403;

export const useSlice3Resource = <T>(load: () => Promise<T>) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    setForbidden(false);
    try {
      setData(await load());
    } catch (caught) {
      setError(true);
      setForbidden(isForbiddenError(caught));
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, forbidden, reload };
};
