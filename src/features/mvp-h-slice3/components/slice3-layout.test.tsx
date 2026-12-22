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
    expect(split.className).toContain('shell:gap-x-odok-split-gap');
    expect(split.className).toContain('shell:grid-split-aside-360');
    unmount();
    const declare = frame('declare').container;
    expect(
      declare.querySelector('[data-split-aside]')!.parentElement!.className
    ).toContain('shell:gap-x-odok-split-gap-declare');
  });
});

describe('Slice3Page 큰 머리(hero) 위치 (fqa5-s1j, 시안 p58-path.html .hero{grid-column:1/-1})', () => {
  test('T-FQA5-HERO1 두 칸 틀이면 hero 는 격자 첫 칸으로 두 칸을 가로지른다', () => {
    const { container } = frame('aside-340');
    const split = container.querySelector('[data-split-aside]')!.parentElement!;
    const hero = screen.getByText('제목').parentElement!;
    expect(hero.parentElement).toBe(split);
    expect(hero.className).toContain('col-span-full');
    expect(split.firstElementChild).toBe(hero);
  });

  test('T-FQA5-HERO2 머리 아래 가로지르는 줄(toolbar)이 있으면 hero 는 격자 밖에 둔다(머리 → 줄 → 격자 순서)', () => {
    const { container } = render(
      <Slice3Page
        width="wide"
        asideRatio="best-360"
        hero={<h1>제목</h1>}
        toolbar={<div>줄</div>}
        aside={<aside>오른쪽</aside>}
      >
        <section>왼쪽</section>
      </Slice3Page>
    );
    const split = container.querySelector('[data-split-aside]')!.parentElement!;
    expect(split.contains(screen.getByText('제목'))).toBe(false);
  });

  test('T-FQA5-HERO3 단열(aside 없음)은 그대로다', () => {
    const { container } = render(
      <Slice3Page hero={<h1>제목</h1>}>
        <section>본문</section>
      </Slice3Page>
    );
    expect(container.querySelector('[data-split-aside]')).toBeNull();
    expect(screen.getByText('제목')).toBeInTheDocument();
  });
});
