import {
  PRODUCTION_HOST_PATTERN,
  buildNoindexHeaders,
  buildSeoRedirects,
} from '@/config/seo';
import { describe, expect, it } from 'vitest';

describe('GEO-10 운영 밖 noindex', () => {
  it('운영 빌드 응답에는 noindex 를 붙이지 않는다', () => {
    expect(buildNoindexHeaders('production')).toEqual([]);
  });

  it.each(['dev', 'preview', 'local'] as const)(
    '%s 빌드도 운영 호스트는 제외한다',
    (environment) => {
      const [rule] = buildNoindexHeaders(environment);
      expect(rule?.headers).toEqual([
        { key: 'X-Robots-Tag', value: 'noindex' },
      ]);
      expect(rule?.missing).toEqual([
        { type: 'host', value: PRODUCTION_HOST_PATTERN },
      ]);
    }
  );

  it('운영 호스트 판별식은 두 운영 주소만 잡는다', () => {
    const pattern = new RegExp(`^${PRODUCTION_HOST_PATTERN}$`);
    expect(pattern.test('hongong.today')).toBe(true);
    expect(pattern.test('www.hongong.today')).toBe(true);
    expect(pattern.test('dev.hongong.today')).toBe(false);
    expect(pattern.test('localhost')).toBe(false);
  });
});

describe('GEO-01·05 301', () => {
  const rules = buildSeoRedirects();

  it('검색 주소 정리는 전부 301 이고 www 넘김은 www 호스트에만 건다', () => {
    const adLandings = ['/winter', '/g2'];
    for (const rule of rules.filter((r) => !adLandings.includes(r.source)))
      expect(rule).toHaveProperty('statusCode', 301);
    const wwwRules = rules.filter((rule) =>
      rule.destination.startsWith('https://hongong.today')
    );
    expect(wwwRules).toHaveLength(2);
    for (const rule of wwwRules)
      expect(rule.has?.[0]).toHaveProperty('value', 'www.hongong.today');
  });

  it.each(['/winter', '/g2'])(
    '광고 착지 %s 는 /program 으로 임시 이동한다',
    (source) => {
      // 목적지에 쿼리를 적지 않아야 Next 가 들어온 utm 을 그대로 넘긴다.
      expect(rules).toContainEqual({
        source,
        destination: '/program',
        statusCode: 307,
      });
    }
  );

  it('옛 실명 주소를 새 주소로 보낸다', () => {
    expect(rules).toContainEqual({
      source: '/teachers/jo-sungjin',
      destination: '/teachers/rene-t',
      statusCode: 301,
    });
  });
});

describe('GEO-01 www 넘김 제외 주소', () => {
  const source = buildSeoRedirects()[0]?.source ?? '';
  const pattern = new RegExp(`^/(?:${source.slice('/:path('.length, -1)})$`);

  it.each([
    '/api/v1/public/column-articles',
    '/_next/static/a.js',
    '/.well-known/assetlinks.json',
    '/sw.js',
  ])('%s 는 넘기지 않는다', (path) => {
    expect(pattern.test(path)).toBe(false);
  });

  it.each(['/', '/program', '/community/column/479'])(
    '%s 는 넘긴다',
    (path) => {
      expect(pattern.test(path)).toBe(true);
    }
  );
});
