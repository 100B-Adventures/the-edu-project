import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { parsePublicReleaseNotes as parseUntyped } from '../../../scripts/release-notes.mjs';
import {
  CURRENT_PUBLIC_RELEASE_NOTE,
  PUBLIC_RELEASE_NOTES,
} from './release-notes';

const parsePublicReleaseNotes = parseUntyped as (
  source: string
) => Array<{ version: string }>;

// 버전 문자열을 박지 않는다. 릴리스마다 깨지던 스냅샷 시험을 코드가 보장하는 규칙으로 바꿨다.
const releaseManifest = readFileSync(
  path.resolve(process.cwd(), '../RELEASE.md'),
  'utf8'
);

describe('공개 업데이트 기록 생성 계약', () => {
  it('REL-UNIT-001 정상: 생성물은 RELEASE.md public_note 를 같은 순서·같은 버전으로 담는다', () => {
    const fromManifest = parsePublicReleaseNotes(releaseManifest);

    expect(PUBLIC_RELEASE_NOTES.length).toBeGreaterThan(0);
    expect(PUBLIC_RELEASE_NOTES.map(({ version }) => version)).toEqual(
      fromManifest.map(({ version }) => version)
    );
    expect(
      new Set(PUBLIC_RELEASE_NOTES.map(({ version }) => version)).size
    ).toBe(PUBLIC_RELEASE_NOTES.length);
  });

  it('REL-UNIT-002 거절: 필수 항목이 빠졌거나 버전이 중복된 public_note 는 생성을 거절한다', () => {
    const block = (version: string, extra = '') =>
      [
        'public_note:',
        `  version: "${version}"`,
        '  date: "2026-01-01"',
        '  title: "제목"',
        '  notify: false',
        '  try_href: "/"',
        '  body:',
        '    - "본문"',
        extra,
      ].join('\n');

    expect(() =>
      parsePublicReleaseNotes('public_note:\n  version: "v1"\n')
    ).toThrow();
    expect(() =>
      parsePublicReleaseNotes(`${block('v1')}\n${block('v1')}`)
    ).toThrow(/중복/);
    expect(
      parsePublicReleaseNotes(`${block('v2')}\n${block('v1')}`).map(
        (n) => n.version
      )
    ).toEqual(['v2', 'v1']);
  });

  it('REL-UNIT-003 정상: 알림 카드가 쓰는 현재 기록은 RELEASE.md 맨 위 기록이다', () => {
    expect(CURRENT_PUBLIC_RELEASE_NOTE).toBe(PUBLIC_RELEASE_NOTES[0]);
  });
});
