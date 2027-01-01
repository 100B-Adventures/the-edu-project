import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = (name: string) =>
  readFileSync(join(process.cwd(), 'src/styles', name), 'utf8');

/** D-193(2027-01-01, 색 비교판 L1): 주 행동 하나만 주황, 그 밖의 큰 버튼은 검정. */
describe('색 토큰 (주황 key / 검정 cta / 작은 주황 글자)', () => {
  it('CTA-1 L1 색 값', () => {
    const g = css('globals.css');
    expect(g).toMatch(/--odok-acc:\s*#ff5500;/);
    expect(g).toMatch(/--odok-key:\s*#ff5500;/);
    expect(g).toMatch(/--odok-ink:\s*#1a1a1a;/);
    expect(g).toMatch(/--odok-acc-text:\s*#de3500;/);
    expect(g).toMatch(/--system-background:\s*#ffffff;/);
  });

  it('CTA-2 큰 버튼 odok-cta 는 검정', () => {
    expect(css('globals.css')).toMatch(
      /--color-odok-cta:\s*var\(--odok-ink\);/
    );
  });

  it('CTA-3 작은 주황 글자는 진한 값을 읽는다', () => {
    expect(css('globals.css')).toMatch(
      /--text-color-orange-9:\s*var\(--odok-acc-text\);/
    );
  });

  it('CTA-4 셸·화면 범위에서 주색을 덮어쓰지 않는다', () => {
    const shell = css('mvp-h-shell.css');
    expect(shell).not.toMatch(/--color-orange-9\s*:/);
    expect(shell).not.toMatch(/--color-odok-cta\s*:/);
  });
});
