import { beforeEach, describe, expect, it } from 'vitest';

import { ga4InitScript } from './ga4';
import { INTERNAL_MARKER_KEY } from './internal-marker';

type W = Record<string, unknown>;

const run = (search: string) => {
  document.head.innerHTML = '';
  delete (window as unknown as W).dataLayer;
  delete (window as unknown as W).gtag;
  delete (window as unknown as W).__analyticsBlocked;
  window.history.replaceState({}, '', `/${search}`);
  new Function(ga4InitScript('G-TEST123'))();
  const layer = (window as unknown as { dataLayer: unknown[][] }).dataLayer;
  const config = Array.from(layer).find((a) => a[0] === 'config');
  return (config as unknown[])[2] as Record<string, unknown>;
};

const cookies = () => document.cookie;

describe('내부 표식 링크 (sj_internal)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = `${INTERNAL_MARKER_KEY}=; Max-Age=0; Path=/`;
  });

  it('?internal=1 은 localStorage·쿠키를 저장하고 첫 config 에 traffic_type=internal 을 싣는다', () => {
    const cfg = run('?internal=1');
    expect(cfg.traffic_type).toBe('internal');
    expect(localStorage.getItem(INTERNAL_MARKER_KEY)).toBe('1');
    expect(cookies()).toContain(`${INTERNAL_MARKER_KEY}=1`);
  });

  it('표식이 저장된 뒤에는 주소에 internal 이 없어도 traffic_type 이 실린다', () => {
    run('?internal=1');
    expect(run('').traffic_type).toBe('internal');
  });

  it('쿠키만 남아 있어도(localStorage 비움) 표식이 유지된다', () => {
    run('?internal=1');
    localStorage.clear();
    expect(run('').traffic_type).toBe('internal');
  });

  it('?internal=0 은 둘 다 지우고 traffic_type 을 싣지 않는다', () => {
    run('?internal=1');
    const cfg = run('?internal=0');
    expect(cfg.traffic_type).toBeUndefined();
    expect(localStorage.getItem(INTERNAL_MARKER_KEY)).toBeNull();
    expect(cookies()).not.toContain(`${INTERNAL_MARKER_KEY}=1`);
    expect(run('').traffic_type).toBeUndefined();
  });

  it('표식이 없는 일반 방문은 traffic_type 이 없고 기존 옵션은 그대로다', () => {
    const cfg = run('');
    expect(cfg.traffic_type).toBeUndefined();
    expect(cfg.allow_google_signals).toBe(false);
    expect(cfg.allow_ad_personalization_signals).toBe(false);
  });
});
