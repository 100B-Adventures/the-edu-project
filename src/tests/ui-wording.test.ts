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

let cachedSources: { name: string; code: string }[] | undefined;

/** 파일 목록과 읽기는 검사끼리 나눠 쓴다. */
const screenSources = () =>
  (cachedSources ??= sourceFiles(SRC).map((file) => ({
    name: path.relative(SRC, file),
    code: readFileSync(file, 'utf8'),
  })));

const usesVersionPan = (text: string) =>
  Object.keys(ALLOWED_WORDS)
    .reduce((rest, word) => rest.replaceAll(word, ''), text)
    .includes('판');

const violationsIn = (
  fileName: string,
  code: string,
  isViolation: (text: string) => boolean = usesVersionPan,
  mayViolate: (code: string) => boolean = isViolation
): string[] => {
  // 구문 분석이 느려 부하가 높으면 시간을 넘긴다. 원문에 낱말이 없는 파일은 분석하지 않는다.
  // 유니코드 이스케이프(\uXXXX)로 적은 한글은 이 거름에서 빠진다.
  if (!mayViolate(code)) return [];
  const source = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest);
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
    if (isViolation(text)) {
      const { line } = source.getLineAndCharacterOfPosition(
        node.getStart(source)
      );
      found.push(`${fileName}:${line + 1} ${text.trim()}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

/**
 * 화면에 쓰지 않는 개발 용어(ux-writing.md 1절 2번).
 * 넣지 않은 낱말: 데이터(계정·개인정보 삭제 안내에서 사용자가 아는 뜻), PNG·URL(올릴 파일 형식과 주소),
 * 행·띠·칸(일상 낱말과 겹친다).
 */
const SYSTEM_WORDS = [
  '세션',
  '토큰',
  '슬롯',
  '세그먼트',
  '큐',
  '이월',
  '리소스',
  '스키마',
  '폴백',
  '파이프라인',
  '응답',
  '서버',
];

/** 개발 용어를 그대로 두는 파일. 경로 앞부분과 이유를 적는다. */
const SYSTEM_WORD_EXCEPTIONS: Record<string, string> = {
  'features/admin-': '관리자 화면',
  'features/open-challenge-admin/': '관리자 화면',
  'app/(public)/privacy/':
    '법정 고지의 처리 방식 설명(세션 리플레이, 업체 서버)',
  'providers/session/session-context.tsx': '개발자에게만 보이는 던지는 오류',
};

const hasSystemWord = (text: string) => {
  const rest = text.replaceAll('큐레', '');
  return SYSTEM_WORDS.some((word) => rest.includes(word));
};

// '[auth] …' 처럼 대괄호 머리표가 붙은 글은 콘솔 기록이다.
const usesSystemWord = (text: string) =>
  !text.startsWith('[') && hasSystemWord(text);

/** 화면 글에서 걷어 낸 말. 영문 항목 이름은 한글 문장에 섞였을 때만 본다. */
const RETIRED_WORDS = /클리어|집계 미지원|체크포인트|기준선/;
const FIELD_NAME = /(?<![A-Za-z_])(rating|comment|ROLE|Role)(?![A-Za-z_])/;
const usesRetiredWord = (text: string) =>
  RETIRED_WORDS.test(text) || (/[가-힣]/.test(text) && FIELD_NAME.test(text));

describe('화면 글의 내부 용어', () => {
  it('UIW-1 거절: 버전 뜻의 판은 찾아내고 판서·판매 같은 낱말은 지나간다', () => {
    const code = `const a = '새 판이 나왔어요'; const b = '판서 사진'; // 이 판\nconst c = <p>{n}판</p>;`;

    expect(violationsIn('a.tsx', code)).toEqual([
      'a.tsx:1 새 판이 나왔어요',
      'a.tsx:2 판',
    ]);
  });

  it('UIW-2 화면 소스에 버전 뜻의 판이 없다', () => {
    const found = screenSources().flatMap(({ name, code }) =>
      violationsIn(name, code)
    );

    expect(
      found,
      '버전 뜻이 아닌 낱말이 걸렸으면 ALLOWED_WORDS 에 낱말과 이유를 적는다'
    ).toEqual([]);
  });

  it('UIW-3 거절: 개발 용어는 찾아내고 콘솔 머리표 글과 주석은 지나간다', () => {
    const code = `const a = '서버 오류가 발생했어요'; const b = '[auth] 세션 갱신 실패'; // 토큰`;

    expect(violationsIn('a.ts', code, usesSystemWord)).toEqual([
      'a.ts:1 서버 오류가 발생했어요',
    ]);
  });

  it('UIW-4 관리자 화면 밖의 화면 소스에 개발 용어가 없다', () => {
    const found = screenSources().flatMap(({ name, code }) =>
      Object.keys(SYSTEM_WORD_EXCEPTIONS).some((prefix) =>
        name.startsWith(prefix)
      )
        ? []
        : violationsIn(name, code, usesSystemWord, hasSystemWord)
    );

    expect(
      found,
      '사용자가 아는 뜻으로 쓴 글이면 SYSTEM_WORD_EXCEPTIONS 에 파일과 이유를 적는다'
    ).toEqual([]);
  });

  it('UIW-5 거절: 걷어 낸 말은 찾아내고 상수 이름과 주석은 지나간다', () => {
    const code = `const a = '클리어했어요'; const b = 'rating 을 골라 주세요'; const c = 'ROLE_ADMIN'; // 기준선`;

    expect(violationsIn('a.ts', code, usesRetiredWord, () => true)).toEqual([
      'a.ts:1 클리어했어요',
      'a.ts:1 rating 을 골라 주세요',
    ]);
  });

  it('UIW-6 화면 소스에 걷어 낸 말이 없다', () => {
    const found = screenSources().flatMap(({ name, code }) =>
      violationsIn(name, code, usesRetiredWord, () =>
        /클리어|집계 미지원|체크포인트|기준선|rating|comment|ROLE|Role/.test(
          code
        )
      )
    );

    expect(found, '사용자가 아는 말로 고친다').toEqual([]);
  });
});
