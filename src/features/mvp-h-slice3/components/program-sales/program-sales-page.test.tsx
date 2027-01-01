import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import { ProgramSalesPage } from './program-sales-page';

const trackViewItem = vi.hoisted(() => vi.fn());
vi.mock('@/shared/lib/analytics/funnel', () => ({ trackViewItem }));

const state = vi.hoisted(() => ({
  program: null as null | {
    courseId: number;
    productId: number;
    price: number;
  },
}));

vi.mock('../../hooks/use-sales-offers', () => ({
  useSalesOffers: () => ({
    data: { program: state.program, ebook: null },
    loading: false,
    error: false,
    reload: vi.fn(),
  }),
}));

describe('58일 판매 한 쪽 화면 (시안 3.1.9 pub.sales, screen-diff G절)', () => {
  test('상품을 읽으면 view_item 을 한 번, 못 읽으면 0번 보낸다', () => {
    trackViewItem.mockReset();
    state.program = null;
    const { unmount } = render(<ProgramSalesPage />);
    expect(trackViewItem).not.toHaveBeenCalled();
    unmount();

    state.program = { courseId: 1, productId: 2, price: 290000 };
    render(<ProgramSalesPage />);
    expect(trackViewItem).toHaveBeenCalledTimes(1);
    expect(trackViewItem).toHaveBeenCalledWith('program', {
      courseId: 1,
      productId: 2,
      price: 290000,
      planType: 'MANAGED',
    });
    state.program = null;
  });

  test('T-PGM-1 시안의 16개 구역이 순서대로 있다', () => {
    render(<ProgramSalesPage />);
    const ids = [
      'program-hero',
      'program-stats',
      'program-gallery',
      'program-pain',
      'program-fit',
      'program-cause',
      'program-compare',
      'program-plan',
      'program-outs',
      'program-try',
      'program-gate',
      'program-alone',
      'program-reviews',
      'program-offer',
      'program-faq',
      'program-steps',
    ];
    const nodes = ids.map((id) => screen.getByTestId(id));
    nodes.reduce((prev, cur) => {
      expect(
        prev.compareDocumentPosition(cur) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      return cur;
    });
  });

  test('T-PGM-2 첫 버튼은 레벨 테스트로 가고 결제를 바로 시작하지 않는다', () => {
    render(<ProgramSalesPage />);
    const hero = screen.getByTestId('program-hero');
    expect(
      within(hero).getByRole('link', { name: '레벨 테스트 받기' })
    ).toHaveAttribute('href', '/level');
    expect(
      within(hero).getByRole('link', { name: '58일 일정 보기' })
    ).toHaveAttribute('href', '#program-plan');
    expect(screen.queryByRole('link', { name: /결제/ })).toBeNull();
  });

  test('T-PGM-3 가격은 서버 상품 값을 우선하고 없으면 시안 값(280,000원)을 쓴다', () => {
    const { unmount } = render(<ProgramSalesPage />);
    expect(
      within(screen.getByTestId('program-buy-card')).getByText('280,000원')
    ).toBeVisible();
    unmount();
    state.program = { courseId: 1, productId: 2, price: 290000 };
    render(<ProgramSalesPage />);
    expect(
      within(screen.getByTestId('program-buy-card')).getByText('290,000원')
    ).toBeVisible();
    state.program = null;
  });

  test('T-PGM-4 "내 얘기" 칸을 누르면 고른 개수가 바뀌고 문제 뒤집기가 답을 보인다', async () => {
    const user = userEvent.setup();
    render(<ProgramSalesPage />);
    const pain = screen.getByTestId('program-pain');
    expect(within(pain).getByText('0개 골랐어요.')).toBeVisible();
    await user.click(
      within(pain).getByRole('button', {
        name: '노트는 예쁘게 베껴 두고 다시 안 본다',
      })
    );
    expect(within(pain).getByText('1개 골랐어요.')).toBeVisible();
    const tryit = screen.getByTestId('program-try');
    await user.click(
      within(tryit).getByRole('button', { name: '풀어 보고 뒤집기' })
    );
    expect(within(tryit).getByText(/답은 \(4, 0\)/)).toBeVisible();
  });

  test('T-PGM-5 390 구매 막대는 화면 맨 끝(구매 카드 뒤)에서 아래 탭 위에 붙어 따라오고(max-shell:sticky, fixed 아님) 좁은 폭엔 구매 카드가 없다', () => {
    render(<ProgramSalesPage />);
    const page = screen.getByTestId('mvp-h-slice3-page');
    const bar = screen.getByTestId('program-sale-bar');
    const card = screen.getByTestId('program-buy-card');
    // 막대는 main 의 직계 마지막 자식 = 구매 카드(aside)보다 뒤
    expect(page.lastElementChild).toBe(bar);
    expect(
      card.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    // 좁은 폭(1023 이하)에서는 구매 카드 칸을 그리지 않는다(시안 saleLayout)
    expect(card.closest('[data-split-aside]')?.className).toContain(
      'max-shell:hidden'
    );
    expect(bar.className).toContain('max-shell:sticky');
    expect(bar.className).toContain('max-shell:bottom-odok-tabbar-total');
    expect(bar.className).not.toContain('env(safe-area-inset-bottom)');
    expect(bar.className).not.toMatch(/(^|\s)fixed(\s|$)/);
    expect(bar.className).toContain('shell:hidden');
    expect(
      within(bar).getByRole('link', { name: '레벨 테스트 받기' })
    ).toHaveAttribute('href', '/level');
  });
});

describe('58일 판매 화면 시안 모양 (디자인 판정 S1~S7)', () => {
  test('T-PGM-6 고르기 6칸마다 체크 네모가 있고 자주 묻는 것은 첫 항목만 펼친 채다', () => {
    render(<ProgramSalesPage />);
    expect(screen.getAllByTestId('program-pain-box')).toHaveLength(6);
    const items = screen.getByTestId('program-faq').querySelectorAll('details');
    expect([...items].map((item) => item.open)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  test('T-PGM-6b 자주 묻는 것은 하나만 열리도록 같은 name 으로 묶인다(흐름 A022)', () => {
    render(<ProgramSalesPage />);
    const items = screen.getByTestId('program-faq').querySelectorAll('details');
    expect(
      new Set([...items].map((item) => item.getAttribute('name')))
    ).toEqual(new Set(['program-faq-answers']));
  });

  test('T-PGM-7 조건 한 줄은 열기 전까지 가리고, 열면 보인다', async () => {
    const user = userEvent.setup();
    render(<ProgramSalesPage />);
    const hint = screen.getByTestId('program-gate-hint');
    expect(hint).toHaveAttribute('aria-hidden', 'true');
    await user.click(screen.getByRole('button', { name: '한 줄 열어 보기' }));
    expect(hint).toHaveAttribute('aria-hidden', 'false');
  });
});
