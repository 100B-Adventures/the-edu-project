import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { HomeDeclarations } from './home-declarations';

const item = (id: number) =>
  ({ id, title: `다짐 ${id}`, preview: null, authorAlias: null }) as never;

describe('자기선언 흐름 멈춤', () => {
  it('흐를 때는 목록이 키보드 초점을 받고, 한 장이면 받지 않는다', () => {
    const { rerender } = render(
      <HomeDeclarations items={[item(1), item(2)]} />
    );
    const list = screen.getByRole('list', { name: '공개선언 목록' });
    expect(list).toHaveAttribute('tabindex', '0');
    rerender(<HomeDeclarations items={[item(1)]} />);
    expect(list).not.toHaveAttribute('tabindex');
  });

  it('초점 테두리는 목록이 아니라 바깥 상자에 그린다(흐림·카드에 잘리지 않게)', () => {
    render(<HomeDeclarations items={[item(1), item(2)]} />);
    const list = screen.getByRole('list', { name: '공개선언 목록' });
    expect(list).toHaveClass('outline-hidden');
    expect(list.parentElement).toHaveClass(
      'has-[>ul:focus-visible]:outline-2',
      'has-[>ul:focus-visible]:outline-gray-12'
    );
  });

  it('마우스를 올리거나 초점이 들어오면 움직임을 멈춘다', () => {
    const css = readFileSync(
      path.resolve(process.cwd(), 'src/styles/mvp-h-shell.css'),
      'utf8'
    );
    expect(css).toMatch(
      /\.odok-declaration-flow:hover > li,\s*\.odok-declaration-flow:focus-within > li \{\s*animation-play-state: paused;/
    );
  });
});
