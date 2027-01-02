import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const css = readFileSync(
  path.resolve(process.cwd(), 'src/styles/globals.css'),
  'utf8'
);
// 사이드바를 위 막대 아래로 내리는 규칙의 선택자를 그대로 꺼내 문서에 대어 본다.
const selector = /\n\s*(body:has\(\[data-global-header\][^{]*)\{\s*top:/
  .exec(css)?.[1]
  ?.trim();

const matches = (html: string) => {
  document.body.innerHTML = html;
  return document.querySelectorAll(selector!).length;
};
const HEADER = '<header data-global-header></header>';
const SIDEBAR = '<div data-dashboard-sidebar></div>';

describe('위 막대와 사이드바', () => {
  test('T-SIDE-1 위 막대가 보이는 화면(보호자 공개 화면)에서는 사이드바가 그 아래에서 시작한다', () => {
    expect(selector).toBeTruthy();
    expect(matches(`${HEADER}${SIDEBAR}`)).toBe(1);
  });

  test('T-SIDE-2 위 막대를 숨기는 앱 틀에서는 사이드바가 맨 위에 붙는다', () => {
    expect(
      matches(`${HEADER}<main data-private-app-shell>${SIDEBAR}</main>`)
    ).toBe(0);
  });
});
