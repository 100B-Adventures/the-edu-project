import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// 컴파일된 CSS 에서 .block 같은 display 유틸리티가 줄 자르기 뒤에 나와 display 를 덮는다.
const CLAMP = /(^|\s)([a-z-]+:)?(line-clamp-\d|text-(two|three)-lines)(\s|$)/;
const DISPLAY =
  /(^|\s)([a-z-]+:)?(block|inline-block|flex|inline-flex|grid|inline-grid|inline|contents|flow-root)(\s|$)/;

const root = join(process.cwd(), 'src');
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.tsx') && !file.includes('.test.')
);

describe('줄 자르기 클래스', () => {
  it('display 유틸리티와 함께 붙지 않는다', () => {
    const broken = sources.flatMap((file) =>
      // 따옴표·중괄호·줄바꿈에서 잘라, 템플릿 문자열 안의 클래스 묶음도 본다.
      readFileSync(join(root, file), 'utf8')
        .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '') // 주석의 낱말은 보지 않는다
        .split(/["'`{}\n]/)
        .filter((text) => CLAMP.test(text) && DISPLAY.test(text))
        .map((text) => `${file}: ${text.trim()}`)
    );
    expect(sources.length).toBeGreaterThan(100);
    expect(broken).toEqual([]);
  });
});
