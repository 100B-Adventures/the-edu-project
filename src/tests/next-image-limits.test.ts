import { describe, expect, it } from 'vitest';

import nextConfig from '../../next.config';

describe('P-05 화면 서버 이미지 변환 상한', () => {
  it('[P-05 거절] 1920 보다 넓은 변환과 25MB 넘는 원본은 받지 않는다', () => {
    expect(Math.max(...(nextConfig.images?.deviceSizes ?? [3840]))).toBe(1920);
    expect(nextConfig.images?.maximumResponseBody).toBe(25_000_000);
  });
});
