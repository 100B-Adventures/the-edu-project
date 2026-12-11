import { TUTORIAL_STEPS, hrefFor } from '@/features/tutorial/model/steps';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = join(process.cwd(), 'src/app');

/** 주소 조각을 따라 app 폴더에 page.tsx 가 실제로 있는지 본다((그룹) 폴더는 주소에 안 나오고 [x] 는 아무 값). */
const hasPage = (dir: string, parts: string[]): boolean => {
  if (parts.length === 0) return existsSync(join(dir, 'page.tsx'));
  const [head, ...rest] = parts;
  const entries = readdirSync(dir, { withFileTypes: true }).filter((e) =>
    e.isDirectory()
  );
  return entries.some((entry) => {
    const name = entry.name;
    const next = join(dir, name);
    if (name.startsWith('(')) return hasPage(next, parts);
    if (name === head) return hasPage(next, rest);
    if (name.startsWith('[') && !name.startsWith('[...')) {
      return hasPage(next, rest);
    }
    return false;
  });
};
const routeExists = (href: string) =>
  hasPage(APP, (href.split('?')[0] ?? '').split('/').filter(Boolean));

describe('T-TUT-R 튜토리얼 이동 주소는 앱에 실제 있는 화면이다 (QA B-1)', () => {
  it.each(TUTORIAL_STEPS.map((def) => [def.step, def] as const))(
    '%i단계의 이동 주소가 있는 화면이다',
    (_step, def) => {
      expect(routeExists(def.href), def.href).toBe(true);
    }
  );

  it('4단계는 서버가 준 풀이노트 상세로 가고, 없으면 N회독으로 간다', () => {
    const four = TUTORIAL_STEPS.find((def) => def.step === 4)!;
    expect(hrefFor(four, 42)).toBe('/dashboard/student/solution-notes/42');
    expect(routeExists(hrefFor(four, 42))).toBe(true);
    expect(hrefFor(four, null)).toBe('/dashboard/student/review');
  });

  it('예전에 404 였던 풀이노트 목록 주소는 화면이 없다(되살아나면 이 시험이 알린다)', () => {
    expect(routeExists('/dashboard/student/solution-notes')).toBe(false);
  });
});
