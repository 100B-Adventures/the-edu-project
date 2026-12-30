/** 뒤쪽 서버에 닿지 못했을 때 화면에 돌려줄 값. */
export type BackendFailure = {
  status: 502 | 504;
  code: 'BACKEND_UNREACHABLE' | 'BACKEND_TIMEOUT';
  message: string;
  reason: string;
};

const toFailure = (error: unknown): BackendFailure => {
  const cause = (error as { cause?: { code?: string } } | null)?.cause;
  const reason = cause?.code ?? (error as Error | null)?.name ?? 'UNKNOWN';
  const timedOut = /TIMEOUT|TIMEDOUT|TimeoutError/i.test(reason);
  return {
    status: timedOut ? 504 : 502,
    code: timedOut ? 'BACKEND_TIMEOUT' : 'BACKEND_UNREACHABLE',
    message: '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    reason,
  };
};

/**
 * 읽기(GET)만 한 번 다시 보낸다.
 * 쓰기 요청은 뒤쪽에 이미 닿았을 수 있어 다시 보내지 않는다(제출·결제가 겹친다).
 */
export const fetchBackend = async (
  url: string,
  init: RequestInit
): Promise<{ response: Response } | { failure: BackendFailure }> => {
  const attempts = init.method === 'GET' ? 2 : 1;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return { response: await fetch(url, init) };
    } catch (error) {
      lastError = error;
    }
  }
  return { failure: toFailure(lastError) };
};
