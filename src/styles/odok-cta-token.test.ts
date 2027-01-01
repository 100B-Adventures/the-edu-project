import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = (name: string) =>
  readFileSync(join(process.cwd(), 'src/styles', name), 'utf8');

const hex = (name: string) =>
  css('globals.css').match(new RegExp(`${name}:\\s*(#[0-9a-f]{6});`))![1]!;

const luminance = (color: string) =>
  [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);

const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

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

  it('CTA-5 컴포넌트는 주색·단추색 변수를 범위에서 덮어쓰지 않는다', () => {
    const src = join(process.cwd(), 'src');
    const offenders = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) =>
        /\[--color-(odok-cta|odok-key|orange-\d+):/.test(
          readFileSync(join(src, f), 'utf8')
        )
      );
    expect(offenders).toEqual([]);
  });

  it('CTA-6 주황 12단계는 서로 다른 값이다', () => {
    const steps = Array.from({ length: 12 }, (_, i) =>
      hex(`--orange-${i + 1}`)
    );
    expect(new Set(steps).size).toBe(12);
    for (let i = 1; i < 12; i += 1) {
      expect(luminance(steps[i]!)).toBeLessThan(luminance(steps[i - 1]!));
    }
  });

  it('CTA-7 주황 면 위 흰 작은 글자는 대비 4.5 이상인 면을 쓴다', () => {
    for (const n of [9, 10, 11, 12]) {
      expect(contrast(hex(`--orange-${n}`), '#ffffff')).toBeGreaterThanOrEqual(
        4.5
      );
    }
    expect(css('globals.css')).toMatch(
      /:is\(\.bg-orange-7, \.bg-key-color-primary, \.bg-odok-acc\)[^{]*\.text-white[^{]*\{\s*background-color: var\(--orange-9\);/
    );
  });

  it('CTA-8 약점 트리 칸의 글자는 대비 4.5 이상이다', () => {
    const ink = hex('--odok-ink');
    expect(contrast(hex('--tree-progress'), ink)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(hex('--tree-weak'), hex('--orange-12'))
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('--tree-mastered'), '#ffffff')).toBeGreaterThanOrEqual(
      4.5
    );
  });
});
