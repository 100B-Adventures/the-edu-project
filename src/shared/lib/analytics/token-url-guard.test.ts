import { afterEach, describe, expect, it, vi } from 'vitest';

import { isTokenBearingUrl } from './ad-pixels';
import { ga4InitScript } from './ga4';
import {
  ANALYTICS_BLOCKED_FLAG,
  sanitizeAnalyticsUrl,
  sanitizeAnalyticsUrlScript,
  tokenUrlGuardScript,
} from './token-url-guard';

const flags = window as unknown as Record<string, unknown>;

// 스크립트 본문은 전역 window 를 받는다. location·referrer 만 갈아 끼운 가짜를 넘겨 실행한다.
const run = (href: string, referrer = '') => {
  const assign = vi.fn();
  const replace = vi.fn();
  const pushState = vi.fn();
  const replaceState = vi.fn();
  const url = new URL(href);
  const fake: Record<string, unknown> = {
    location: {
      href,
      origin: url.origin,
      hostname: url.hostname,
      assign,
      replace,
    },
    history: { pushState, replaceState },
  };
  const source = tokenUrlGuardScript().replace(/\(window\);$/, '(w);');
  new Function('w', 'document', source)(fake, { referrer });
  return { fake, assign, replace, pushState, replaceState };
};

const history = (fake: Record<string, unknown>) =>
  fake.history as {
    pushState: (s: unknown, n: string, u?: string) => void;
    replaceState: (s: unknown, n: string, u?: string) => void;
  };

describe('토큰 주소 차단 스크립트', () => {
  afterEach(() => {
    delete flags[ANALYTICS_BLOCKED_FLAG];
  });

  it.each([
    'https://hongong.today/invite/abc',
    'https://hongong.today/invite?token=abc',
    'https://hongong.today/invite/challenge/abc',
    'https://hongong.today/friends/challenge/abc/result',
    'https://hongong.today/register?token=abc',
    'https://hongong.today/open-challenge/1?inviteToken=abc',
    'https://hongong.today/select-role?redirect=%2Finvite%2Fchallenge%2Fabc',
    'https://hongong.today/login?from=%2Finvite%2Fabc',
    'https://hongong.today/login?redirect=%2Fregister%3Ftoken%3Dabc',
    'https://hongong.today/login?code=PAY_PROCESS_CANCELED',
    'https://hongong.today/reset-password?token=abc',
    'https://hongong.today/checkout?courseId=1&code=aB3xYz9',
    'https://hongong.today/checkout?courseId=1&inviteCode=ABC',
    'https://hongong.today/checkout?courseId=1&token=ABC',
  ])('%s 은 분석을 끈다', (href) => {
    expect(run(href).fake[ANALYTICS_BLOCKED_FLAG]).toBe(true);
  });

  it.each([
    'https://hongong.today/',
    'https://hongong.today/dashboard/student',
    'https://hongong.today/learning',
    'https://hongong.today/invitee',
    'https://hongong.today/?utm_source=meta&fbclid=abc',
    'https://hongong.today/checkout?courseId=1&productId=2&code=PAY_PROCESS_CANCELED&message=%EC%B7%A8%EC%86%8C&orderId=ORD-5',
    'https://hongong.today/login?from=%2Fdashboard%2Fstudent',
    'https://hongong.today/login?redirect=%2F%2Fother.example%2Finvite%2Fabc',
  ])('%s 은 분석을 유지한다', (href) => {
    expect(run(href).fake[ANALYTICS_BLOCKED_FLAG]).toBeUndefined();
  });

  it('결제 취소 주소는 광고 픽셀 쪽 판정에서도 토큰 주소가 아니다', () => {
    expect(
      isTokenBearingUrl('/checkout', '?code=USER_CANCEL&orderId=ORD-5')
    ).toBe(false);
    expect(isTokenBearingUrl('/register', '?code=USER_CANCEL')).toBe(true);
  });

  it('같은 출처 직전 페이지가 토큰 주소면 끄고, 다른 출처는 무시한다', () => {
    const home = 'https://hongong.today/';
    expect(
      run(home, 'https://hongong.today/invite/abc').fake[ANALYTICS_BLOCKED_FLAG]
    ).toBe(true);
    expect(
      run(home, 'https://other.example/invite/abc').fake[ANALYTICS_BLOCKED_FLAG]
    ).toBeUndefined();
  });

  it('SPA 로 토큰 주소에 가면 pushState 대신 전체 이동한다', () => {
    const { fake, assign, pushState } = run('https://hongong.today/');

    history(fake).pushState({}, '', '/invite/abc');

    expect(assign).toHaveBeenCalledWith('/invite/abc');
    expect(pushState).not.toHaveBeenCalled();
  });

  it('replaceState 도 같다', () => {
    const { fake, replace, replaceState } = run('https://hongong.today/');

    history(fake).replaceState({}, '', '/register?token=abc');

    expect(replace).toHaveBeenCalledWith('/register?token=abc');
    expect(replaceState).not.toHaveBeenCalled();
  });

  it('일반 이동과 주소 없는 history 호출은 그대로 통과시킨다', () => {
    const { fake, assign, pushState, replaceState } = run(
      'https://hongong.today/'
    );

    history(fake).pushState({}, '', '/courses');
    history(fake).replaceState({ a: 1 }, '');

    expect(pushState).toHaveBeenCalledTimes(1);
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it('이미 차단된 문서는 history 를 건드리지 않아 이동 반복이 없다', () => {
    const { fake, pushState } = run('https://hongong.today/invite/abc');

    expect(history(fake).pushState).toBe(pushState);
  });

  it('판정이 픽셀 쪽 기준과 같다', () => {
    for (const [path, search] of [
      ['/invite/abc', ''],
      ['/friends/challenge/a', ''],
      ['/courses', '?code=1'],
      ['/courses', ''],
      ['/select-role', '?redirect=%2Finvite%2Fchallenge%2Fabc'],
      ['/login', '?from=%2Fdashboard%2Fstudent'],
    ] as const) {
      const blocked = run(`https://hongong.today${path}${search}`).fake[
        ANALYTICS_BLOCKED_FLAG
      ];
      expect(Boolean(blocked)).toBe(isTokenBearingUrl(path, search));
    }
  });

  it.each([
    'https://hongong.today/',
    'https://www.hongong.today/',
    'https://HONGONG.today/',
  ])('운영 호스트 %s 에서는 분석을 켠다', (href) => {
    expect(run(href).fake[ANALYTICS_BLOCKED_FLAG]).toBeUndefined();
  });

  it.each([
    'http://localhost:3000/',
    'http://127.0.0.1:3000/',
    'https://stage.hongong.today/',
    'https://d-edu.site/',
    'https://hongong.today.evil.example/',
  ])('운영 호스트가 아닌 %s 에서는 분석을 끈다', (href) => {
    expect(run(href).fake[ANALYTICS_BLOCKED_FLAG]).toBe(true);
  });
});

describe('분석 전송 주소 정리', () => {
  it.each([
    [
      'https://hongong.today/register?token=abc&x=1',
      'https://hongong.today/register?x=1',
    ],
    [
      'https://hongong.today/invite/abc123',
      'https://hongong.today/invite/:token',
    ],
    [
      'https://hongong.today/friends/challenge/abc/result',
      'https://hongong.today/friends/challenge/:token',
    ],
    [
      'https://hongong.today/open-challenge/1?inviteToken=a&code=b&secret=c',
      'https://hongong.today/open-challenge/1',
    ],
    [
      'https://hongong.today/courses?utm_source=meta',
      'https://hongong.today/courses?utm_source=meta',
    ],
  ])('%s 는 토큰 없는 주소로 바뀐다', (input, expected) => {
    expect(sanitizeAnalyticsUrl(input)).toBe(expected);
    expect(sanitizeAnalyticsUrl(input)).not.toMatch(/abc|token=|inviteToken=/);
  });

  it('인라인판은 TS 판과 같은 결과를 내고 GA4 config 의 page_location·page_referrer 에 쓰인다', () => {
    const inline = new Function(
      'location',
      `${sanitizeAnalyticsUrlScript()}return __sanitizeAnalyticsUrl;`
    )({ href: 'https://hongong.today/' }) as (u: string) => string;

    [
      'https://hongong.today/register?token=abc&x=1',
      'https://hongong.today/invite/abc123',
      'https://hongong.today/courses?utm_source=meta',
    ].forEach((u) => expect(inline(u)).toBe(sanitizeAnalyticsUrl(u)));

    const ga = ga4InitScript('G-TEST');
    expect(ga).toContain('page_location:__sanitizeAnalyticsUrl(location.href)');
    expect(ga).toContain(
      'page_referrer:__sanitizeAnalyticsUrl(document.referrer)'
    );
  });
});

describe('N5 inviteStudyRoomId 는 토큰이 아니다', () => {
  const path = '/dashboard/teacher';

  it('이 이름 하나만 막지 않고, 문서 안 가드도 전체 이동으로 바꾸지 않는다', () => {
    expect(isTokenBearingUrl(path, '?inviteStudyRoomId=12')).toBe(false);
    const page = run(`https://hongong.today${path}`);
    history(page.fake).pushState({}, '', `${path}?inviteStudyRoomId=12`);
    expect(page.assign).not.toHaveBeenCalled();
    expect(page.pushState).toHaveBeenCalled();
    expect(sanitizeAnalyticsUrl(`${path}?inviteStudyRoomId=12`)).toContain(
      'inviteStudyRoomId=12'
    );
  });

  it.each([
    'token',
    'invite',
    'inviteCode',
    'inviteToken',
    'inviteStudyRoomIdx',
    'InviteStudyRoomId',
    'code',
    'secret',
  ])('%s 는 그대로 걸린다', (key) => {
    expect(isTokenBearingUrl(path, `?${key}=abc`)).toBe(true);
    const page = run(`https://hongong.today${path}`);
    history(page.fake).pushState({}, '', `${path}?${key}=abc`);
    expect(page.assign).toHaveBeenCalled();
    expect(sanitizeAnalyticsUrl(`${path}?${key}=abc`)).not.toContain('abc');
  });

  it('토큰과 함께 있으면 여전히 막고, 문서 안 지우기도 토큰만 지운다', () => {
    const search = '?inviteStudyRoomId=12&token=abc';
    expect(isTokenBearingUrl(path, search)).toBe(true);
    const sanitize = new Function(
      'location',
      `${sanitizeAnalyticsUrlScript()}return __sanitizeAnalyticsUrl;`
    )({ href: `https://hongong.today${path}` }) as (url: string) => string;
    expect(sanitize(`${path}${search}`)).toBe(
      `https://hongong.today${path}?inviteStudyRoomId=12`
    );
  });
});
