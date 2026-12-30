import { http } from './http.transport';

export const refreshSession = async (): Promise<void> => {
  await http.bff.client.get('/api/v1/auth/refresh');
};

let refreshPromise: Promise<void> | null = null;

export const ensureRefreshSession = async (): Promise<void> => {
  if (refreshPromise) return refreshPromise;
  refreshPromise = refreshSession()
    .catch((e) => {
      throw e;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
};

/** 인터셉터가 없는 화면 서버 호출용. 401 이면 한 번 갱신하고 다시 보낸다. */
export const withSessionRefresh = async <T>(
  call: () => Promise<T>
): Promise<T> => {
  try {
    return await call();
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response
      ?.status;
    if (status !== 401) throw error;
    try {
      await ensureRefreshSession();
    } catch {
      throw error;
    }
    return call();
  }
};
