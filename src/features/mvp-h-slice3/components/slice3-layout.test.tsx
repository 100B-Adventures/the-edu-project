import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { Slice3Page } from './slice3-layout';

const frame = (ratio: 'declare' | 'best-360' | 'aside-340') =>
  render(
    <Slice3Page
      width="wide"
      asideRatio={ratio}
      hero={<h1>제목</h1>}
      aside={<aside data-testid="right">오른쪽</aside>}
    >
      <section data-testid="left">왼쪽</section>
    </Slice3Page>
  );

const asideCell = () => screen.getByTestId('right').parentElement!;

describe('Slice3Page 오른쪽 칸 슬롯 요청 4건 (B5② → B5①)', () => {
  test('① declare: 1023 이하에서도 올리기 카드는 위로 오지 않는다(시안 3.1.9 declare@390: 머리 카드 → 피드 → 올리기 폼), 다른 비율도 같다', () => {
    const { unmount } = frame('declare');
    expect(asideCell().className).not.toContain('order-first');
    unmount();
    frame('aside-340');
    expect(asideCell().className).not.toContain('order-first');
  });

  test('② declare: 고정 위치는 84px 토큰이다(88 이 아님)', () => {
    const { unmount } = frame('declare');
    expect(asideCell().className).toContain('shell:top-odok-aside-top-declare');
    expect(asideCell().className).not.toContain('top-odok-aside-top ');
    unmount();
    frame('aside-340');
    expect(asideCell().className).toContain('shell:top-odok-aside-top');
  });

  test('③ declare: 안쪽 여백 20·32·64 토큰 클래스를 쓴다', () => {
    const { unmount } = frame('declare');
    expect(screen.getByTestId('mvp-h-slice3-page').className).toContain(
      'odok-page-pad-declare'
    );
    unmount();
    frame('best-360');
    expect(screen.getByTestId('mvp-h-slice3-page').className).not.toContain(
      'odok-page-pad-declare'
    );
  });

  test('④ best-360: 2단 간격 24px 토큰(split-gap), declare 는 28px 토큰', () => {
    const { container, unmount } = frame('best-360');
    const split = container.querySelector('[data-split-aside]')!.parentElement!;
    expect(split.className).toContain('desktop:gap-x-odok-split-gap');
    expect(split.className).toContain('desktop:grid-split-aside-360');
    unmount();
    const declare = frame('declare').container;
    expect(
      declare.querySelector('[data-split-aside]')!.parentElement!.className
    ).toContain('shell:gap-x-odok-split-gap-declare');
  });
});
