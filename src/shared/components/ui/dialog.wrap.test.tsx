import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

import { Dialog } from './dialog';

const css = readFileSync(
  path.resolve(process.cwd(), 'src/styles/globals.css'),
  'utf8'
);

describe('화면 글 줄바꿈', () => {
  test('T-WRAP-1 전역: 낱말 중간에서 꺾지 않고 긴 영문·주소만 끊는다', () => {
    const rule = /:where\(body\)\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('word-break: keep-all');
    expect(rule).toContain('overflow-wrap: break-word');
  });

  test('T-WRAP-2 공통 창의 제목은 줄 길이를 고르게, 설명은 외톨이 줄을 줄인다', () => {
    render(
      <Dialog isOpen>
        <Dialog.Content>
          <Dialog.Title>남은 레벨 테스트 기록이 사라집니다.</Dialog.Title>
          <Dialog.Description>새로 시작하시겠습니까?</Dialog.Description>
        </Dialog.Content>
      </Dialog>
    );
    expect(screen.getByText('남은 레벨 테스트 기록이 사라집니다.')).toHaveClass(
      'text-balance'
    );
    expect(screen.getByText('새로 시작하시겠습니까?')).toHaveClass(
      'text-pretty'
    );
  });
});
