import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// 컴파일된 CSS 에서 .block 같은 display 유틸리티가 줄 자르기 뒤에 나와 display 를 덮는다.
// 같은 변형(없음, md:, 2xl: …)끼리 붙었을 때만 결함이다. 'line-clamp-2 md:block' 은 넓은 화면에서 일부러 푸는 것.
const CLAMP = /^(line-clamp-(\d+|\[[^\]]+\])|text-(two|three)-lines)$/;
const DISPLAY =
  /^(block|inline-block|flex|inline-flex|grid|inline-grid|inline|contents|flow-root)$/;

const parse = (text: string) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      // 대괄호 안의 ':' 는 변형 구분이 아니다.
      const cut = token.search(/:(?![^[\]]*\])[^:]*$/);
      return {
        variant: token.slice(0, cut + 1),
        name: token.slice(cut + 1).replace(/^!/, ''),
      };
    });

const broken = (text: string, orderMatters = false) => {
  const tokens = parse(text);
  return tokens.some(
    (clamp, at) =>
      CLAMP.test(clamp.name) &&
      tokens.some(
        (other, i) =>
          DISPLAY.test(other.name) &&
          other.variant === clamp.variant &&
          // cn(tailwind-merge)은 뒤의 것이 이긴다. 앞선 display 는 지워진다.
          (!orderMatters || i > at)
      )
  );
};

const literals = (code: string) =>
  [...code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map(
    (m) => m[1] ?? m[2] ?? m[3] ?? ''
  );

/** cn( … ) 호출마다 괄호 짝을 맞춰 안의 글자 인자를 잇는다. */
const cnCalls = (code: string) =>
  [...code.matchAll(/\bcn\(/g)].map((match) => {
    let depth = 1;
    let end = match.index + match[0].length;
    for (; end < code.length && depth > 0; end++) {
      if (code[end] === '(') depth++;
      if (code[end] === ')') depth--;
    }
    return literals(code.slice(match.index, end)).join(' ');
  });

const findBroken = (source: string) => {
  const code = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  return [
    // 따옴표·중괄호·줄바꿈에서 잘라, 템플릿 문자열 안의 클래스 묶음도 본다.
    ...code.split(/["'`{}\n]/).filter((text) => broken(text)),
    ...cnCalls(code).filter((text) => broken(text, true)),
  ].map((text) => text.trim());
};

const root = join(process.cwd(), 'src');
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.tsx') && !file.includes('.test.')
);

describe('줄 자르기 클래스', () => {
  it.each([
    ['className="line-clamp-2 block"', true],
    ['className="2xl:line-clamp-2 2xl:block"', true],
    ['className="min-[400px]:line-clamp-2 min-[400px]:block"', true],
    ['className="line-clamp-[3] block"', true],
    ["cn('line-clamp-2', 'block')", true],
    ['className="line-clamp-2 md:block"', false],
    ['className="line-clamp-2 2xl:block"', false],
    ["cn('block', 'line-clamp-2')", false],
    ['className={`text-two-lines block ${tone}`}', true],
  ])('%s → 결함 %s', (source, expected) => {
    expect(findBroken(source).length > 0).toBe(expected);
  });

  it('소스에 display 유틸리티와 함께 붙은 곳이 없다', () => {
    const found = sources.flatMap((file) =>
      findBroken(readFileSync(join(root, file), 'utf8')).map(
        (text) => `${file}: ${text}`
      )
    );
    expect(sources.length).toBeGreaterThan(100);
    expect(found).toEqual([]);
  });
});
