import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  INTERNAL_TRAFFIC_KEY,
  INTERNAL_TRAFFIC_MAX_AGE_SECONDS,
  INTERNAL_TRAFFIC_SCRIPT,
} from './internal-traffic';

type DataLayerItem = unknown;

const run = (search: string) => {
  window.history.replaceState({}, '', `/${search}`);
  new Function(INTERNAL_TRAFFIC_SCRIPT)();
};

// jsdom 의 document.cookie 는 Max-Age 를 보여주지 않아 쓰기 문자열을 직접 잡는다.
let cookieWrites: string[] = [];
let cookieJar = '';

describe('내부 방문 제외 표식', () => {
  beforeEach(() => {
    window.localStorage.clear();
    cookieWrites = [];
    cookieJar = '';
    window.dataLayer = [];
    delete (window as { clarity?: unknown }).clarity;
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => cookieJar,
      set: (v: string) => {
        cookieWrites.push(v);
        const pair = v.split(';')[0] ?? '';
        const name = pair.split('=')[0] ?? '';
        const expired = /Max-Age=0/.test(v);
        const rest = cookieJar
          .split('; ')
          .filter((p) => p && !p.startsWith(`${name}=`));
        cookieJar = (expired ? rest : [...rest, pair]).join('; ');
      },
    });
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  const setCommands = () =>
    (window.dataLayer as DataLayerItem[]).filter((item) => {
      const a = item as ArrayLike<unknown>;
      return a && a[0] === 'set';
    });

  it('?internal=1 이면 localStorage·쿠키에 저장하고 traffic_type=internal 을 설정한다', () => {
    run('?internal=1');
    expect(window.localStorage.getItem(INTERNAL_TRAFFIC_KEY)).toBe('1');
    expect(cookieJar).toContain(`${INTERNAL_TRAFFIC_KEY}=1`);
    const cmds = setCommands();
    expect(cmds).toHaveLength(1);
    expect((cmds[0] as ArrayLike<unknown>)[1]).toEqual({
      traffic_type: 'internal',
    });
  });

  it('쿠키는 Max-Age=31536000(1년)으로 쓴다', () => {
    run('?internal=1');
    expect(INTERNAL_TRAFFIC_MAX_AGE_SECONDS).toBe(31_536_000);
    expect(cookieWrites[0]).toContain('Max-Age=31536000');
    expect(cookieWrites[0]).toContain('Path=/');
  });

  it('?internal=0 이면 저장값 둘 다 지우고 표식을 설정하지 않는다', () => {
    run('?internal=1');
    window.dataLayer = [];
    run('?internal=0');
    expect(window.localStorage.getItem(INTERNAL_TRAFFIC_KEY)).toBeNull();
    expect(cookieJar).not.toContain(INTERNAL_TRAFFIC_KEY);
    expect(setCommands()).toHaveLength(0);
  });

  it('쿼리가 없어도 localStorage 값만 있으면 표식을 유지한다', () => {
    window.localStorage.setItem(INTERNAL_TRAFFIC_KEY, '1');
    run('');
    expect(setCommands()).toHaveLength(1);
  });

  it('쿼리가 없어도 쿠키 값만 있으면 표식을 유지한다', () => {
    cookieJar = `a=b; ${INTERNAL_TRAFFIC_KEY}=1`;
    run('');
    expect(setCommands()).toHaveLength(1);
  });

  it('저장값도 쿼리도 없으면 아무것도 설정하지 않는다(외부 방문자)', () => {
    run('');
    expect(setCommands()).toHaveLength(0);
    expect(cookieWrites).toHaveLength(0);
  });

  it('internal 쿼리가 1/0 이 아니면 무시한다', () => {
    run('?internal=yes');
    expect(window.localStorage.getItem(INTERNAL_TRAFFIC_KEY)).toBeNull();
    expect(setCommands()).toHaveLength(0);
  });

  it('Clarity 가 로드돼 있으면 clarity("set","internal","1") 를 부른다', () => {
    const clarity = vi.fn();
    (window as unknown as { clarity: unknown }).clarity = clarity;
    run('?internal=1');
    expect(clarity).toHaveBeenCalledWith('set', 'internal', '1');
  });

  it('Clarity 가 없어도 오류 없이 지나가고, 나중에 로드되면 load 때 설정한다', () => {
    expect(() => run('?internal=1')).not.toThrow();
    const clarity = vi.fn();
    (window as unknown as { clarity: unknown }).clarity = clarity;
    window.dispatchEvent(new Event('load'));
    expect(clarity).toHaveBeenCalledWith('set', 'internal', '1');
  });

  it('외부 방문자에게는 Clarity 를 건드리지 않는다', () => {
    const clarity = vi.fn();
    (window as unknown as { clarity: unknown }).clarity = clarity;
    run('');
    expect(clarity).not.toHaveBeenCalled();
  });
});
