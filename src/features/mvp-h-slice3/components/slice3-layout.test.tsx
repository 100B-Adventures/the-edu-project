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
  const grid = (props: { heroSpansGrid?: boolean; toolbar?: boolean }) =>
    render(
      <Slice3Page
        width="wide"
        asideRatio="aside-340"
        heroSpansGrid={props.heroSpansGrid}
        toolbar={props.toolbar ? <div>줄</div> : undefined}
        hero={
          <>
            <nav>탭</nav>
            <div>카드</div>
          </>
        }
        aside={<aside>오른쪽</aside>}
      >
        <section>왼쪽</section>
      </Slice3Page>
    );
  const splitOf = (c: HTMLElement) =>
    c.querySelector('[data-split-aside]')!.parentElement!;

  test('T-FQA5-HERO1 heroSpansGrid 면 hero 는 격자 첫 칸으로 두 칸을 가로지른다', () => {
    const { container } = grid({ heroSpansGrid: true });
    const cell = screen.getByText('탭').parentElement!;
    expect(cell.parentElement).toBe(splitOf(container));
    expect(cell.className).toContain('col-span-full');
    expect(splitOf(container).firstElementChild).toBe(cell);
  });

  test('T-FQA5-HERO2 기본은 hero 가 격자 앞 형제다(자기선언의 탭·카드 두 덩어리와 판매의 sr-only hero 가 그대로)', () => {
    const { container } = grid({});
    expect(splitOf(container).contains(screen.getByText('탭'))).toBe(false);
    expect(screen.getByText('탭').parentElement).toBe(
      screen.getByTestId('mvp-h-slice3-page')
    );
    const sr = render(
      <Slice3Page
        hero={<span className="sr-only">머리</span>}
        aside={<aside>오른쪽</aside>}
      >
        <section>왼쪽</section>
      </Slice3Page>
    );
    expect(splitOf(sr.container).contains(screen.getByText('머리'))).toBe(
      false
    );
  });

  test('T-FQA5-HERO3 toolbar 가 있으면 켜도 hero 는 격자 밖(머리 → 줄 → 격자)', () => {
    const { container } = grid({ heroSpansGrid: true, toolbar: true });
    expect(splitOf(container).contains(screen.getByText('탭'))).toBe(false);
  });
});
