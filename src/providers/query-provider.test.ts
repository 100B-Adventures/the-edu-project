import { describe, expect, test } from 'vitest';

import { shouldRetryQuery } from './query-provider';

const http = (status: number) => ({ response: { status } });

describe('조회 재시도 규칙(D7-10)', () => {
  test('T-RETRY-1 403·404 는 다시 시도하지 않는다', () => {
    expect(shouldRetryQuery(0, http(403))).toBe(false);
    expect(shouldRetryQuery(0, http(404))).toBe(false);
  });

  test('T-RETRY-2 5xx 와 네트워크 오류는 한 번만 더 시도한다', () => {
    expect(shouldRetryQuery(0, http(500))).toBe(true);
    expect(shouldRetryQuery(0, new Error('network'))).toBe(true);
    expect(shouldRetryQuery(1, http(500))).toBe(false);
  });
});
