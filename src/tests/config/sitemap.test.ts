import sitemap from '@/app/sitemap';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

describe('GEO-04 사이트맵', () => {
  it('API 에 연결하지 못해도 고정 주소만으로 만든다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('fetch failed'))
    );
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/community/column'))).toBe(true);
    expect(urls.some((url) => url.includes('/profile/teacher/'))).toBe(false);
  });
});
