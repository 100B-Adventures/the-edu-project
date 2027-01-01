/**
 * 화면 글에 버전·저장본 뜻의 '판'을 쓰지 않는다(PRD 264행).
 * 소스의 문자열과 JSX 글만 본다. 주석, 변수 이름, 시험·스토리·목 파일은 보지 않는다.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/** '판'이 들어가도 버전 뜻이 아닌 낱말. 낱말을 늘릴 때는 이유를 적는다. */
const ALLOWED_WORDS: Record<string, string> = {
  게시판: '글을 올리는 곳',
  게임판: '놀이판',
  칠판: '교실의 칠판',
  판서: '선생님이 칠판에 쓴 것',
  판단: '옳고 그름을 가림',
  판정: '맞고 틀림을 정함',
  판별: '구별함. 수학의 판별식',
  판매: '파는 일',
  비판: '비판적 사고',
};

const SRC = path.resolve(__dirname, '..');
const SKIP_DIR = /^(tests|__tests__|mocks|mock|__mocks__)$/;
const SKIP_FILE = /\.(test|spec|stories)\./;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return SKIP_DIR.test(entry.name) ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(entry.name) && !SKIP_FILE.test(entry.name)
      ? [full]
      : [];
  });

const usesVersionPan = (text: string) =>
  Object.keys(ALLOWED_WORDS)
    .reduce((rest, word) => rest.replaceAll(word, ''), text)
    .includes('판');

const violationsIn = (fileName: string, code: string): string[] => {
  const source = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true
  );
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    const text =
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
        ? node.text
        : '';
    if (usesVersionPan(text)) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${fileName}:${line + 1} ${text.trim()}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

describe('화면 글의 내부 용어', () => {
  it('UIW-1 거절: 버전 뜻의 판은 찾아내고 판서·판매 같은 낱말은 지나간다', () => {
    const code = `const a = '새 판이 나왔어요'; const b = '판서 사진'; // 이 판\nconst c = <p>{n}판</p>;`;

    expect(violationsIn('a.tsx', code)).toEqual([
      'a.tsx:1 새 판이 나왔어요',
      'a.tsx:2 판',
    ]);
  });

  it('UIW-2 화면 소스에 버전 뜻의 판이 없다', () => {
    const found = sourceFiles(SRC).flatMap((file) =>
      violationsIn(path.relative(SRC, file), readFileSync(file, 'utf8'))
    );

    expect(found).toEqual([]);
  });
});
