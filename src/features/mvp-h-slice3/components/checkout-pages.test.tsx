import { renderWithProviders } from '@/tests/utils';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutPage } from './checkout-pages';

// CI 러너에서 전체 시험을 병렬로 돌리면 findBy 기본 1초 안에 못 그려 장애 문구 시험 3건이 흔들린다(2026-12-09 PR #848).
// 로컬 단독·폴더 실행은 통과하므로 코드 결함이 아니라 대기 시간 문제다. 이 파일만 5초로 늘린다.
configure({ asyncUtilTimeout: 5000 });

const mocks = vi.hoisted(() => ({
  getCourseProducts: vi.fn(),
  createCourseOrder: vi.fn(),
  search: new URLSearchParams('courseId=7&productId=71'),
}));

vi.mock('next/navigation', async () => ({
  ...(await vi.importActual<object>('next-router-mock')),
  useSearchParams: () => mocks.search,
}));
vi.mock('next/script', () => ({ default: () => null }));
vi.mock('@/entities/course', () => ({
  repository: {
    getCourseProducts: mocks.getCourseProducts,
    createCourseOrder: mocks.createCourseOrder,
  },
}));
vi.mock('../api/slice3.repository', () => ({ slice3Repository: {} }));

const PRODUCTS = [
  { productId: 70, planType: 'SELF_PACED', price: 99000 },
  { productId: 71, planType: 'MANAGED', price: 280000 },
];
const ORDER = {
  orderId: 5,
  orderKey: 'ORD-5',
  amount: 280000,
  currency: 'KRW',
  courseTitle: '58일 프로그램 4기',
  planType: 'MANAGED',
};

const follows = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('결제 화면 틀 (FDD 3.0.7 §19.9, T-FRM-13·14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.search = new URLSearchParams('courseId=7&productId=71');
    mocks.getCourseProducts.mockResolvedValue(PRODUCTS);
    mocks.createCourseOrder.mockResolvedValue(ORDER);
  });

  test('T-FRM-13 구조: STRUCT testid 둘이 있고 시안 순서(제목 → 왼쪽 주문 내용 → 오른쪽 요약)로 놓인다', async () => {
    renderWithProviders(<CheckoutPage />);
    const form = await screen.findByTestId('checkout-form');
    const summary = screen.getByTestId('checkout-summary');
    const title = screen.getByRole('heading', { name: '결제' });
    expect(form.tagName).toBe('SECTION');
    expect(summary.tagName).toBe('ASIDE');
    expect(follows(title, form)).toBe(true);
    expect(follows(form, summary)).toBe(true);
    expect(form.contains(summary)).toBe(false);
  });

  test('T-FRM-13 구조: 왼쪽 칸은 상품 카드 → 상품 선택 → 결제 수단, 요약은 상품 → 결제 → 버튼 → 동의 순서다', async () => {
    renderWithProviders(<CheckoutPage />);
    await screen.findByTestId('checkout-choice');
    const card = screen.getByTestId('checkout-product');
    const choice = screen.getByTestId('checkout-choice');
    const methods = screen.getByTestId('checkout-methods');
    expect(follows(card, choice)).toBe(true);
    expect(follows(choice, methods)).toBe(true);
    expect(
      screen.getAllByRole('radio', { name: /카카오페이|토스페이|카드/ })
    ).toHaveLength(3);
    const summary = screen.getByTestId('checkout-summary');
    const text = summary.textContent ?? '';
    expect(text.indexOf('상품')).toBeLessThan(text.indexOf('결제'));
    const button = screen.getByRole('button', { name: '280,000원 결제하기' });
    const consent = screen.getByRole('checkbox', { name: '환불 안내 동의' });
    expect(follows(button, consent)).toBe(true);
    expect(text).toContain('280,000원');
  });

  test('T-FRM-14 동의 안 하면 결제 버튼이 비활성이다', async () => {
    renderWithProviders(<CheckoutPage />);
    const button = await screen.findByRole('button', {
      name: '280,000원 결제하기',
    });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(screen.getByRole('checkbox', { name: '환불 안내 동의' }));
    expect(button).toBeDisabled();
  });

  test('T-FRM-14 주문 만들기 호출 본문은 변경 전과 같다(courseId·productId·shareCode)', async () => {
    mocks.search = new URLSearchParams('courseId=7&productId=71&ref=MIN3K');
    renderWithProviders(<CheckoutPage />);
    expect(await screen.findByTestId('checkout-code')).toHaveTextContent(
      'MIN3K'
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    );
    await waitFor(() =>
      expect(mocks.createCourseOrder).toHaveBeenCalledWith({
        courseId: 7,
        productId: 71,
        shareCode: 'MIN3K',
      })
    );
    expect(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    ).toBeEnabled();
  });

  test('비회원이 결제를 시작하면(401) 로그인으로 보내고 같은 결제 화면으로 돌아오게 한다', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', {
      ...window.location,
      assign,
      origin: 'http://x',
    });
    mocks.createCourseOrder.mockRejectedValue({
      isAxiosError: true,
      response: { status: 401 },
    });
    mocks.search = new URLSearchParams('courseId=7&productId=71');
    renderWithProviders(<CheckoutPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    );
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith(
        `/login?redirect=${encodeURIComponent('/checkout?courseId=7&productId=71')}`
      )
    );
    vi.unstubAllGlobals();
  });

  test('시안 E-CHK-1 주문 실패는 "결제가 끝나지 않았어요" 카드로 보인다', async () => {
    mocks.createCourseOrder.mockRejectedValue(new Error('x'));
    renderWithProviders(<CheckoutPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    );
    expect(await screen.findByTestId('checkout-error')).toHaveTextContent(
      '결제가 끝나지 않았어요'
    );
  });

  test('거절: 상품 주소가 잘못되면 틀(form·summary)은 남고 안내만 보인다', async () => {
    mocks.search = new URLSearchParams('courseId=abc');
    renderWithProviders(<CheckoutPage />);
    expect(await screen.findByTestId('slice3-status')).toBeInTheDocument();
    expect(screen.getByTestId('checkout-form')).toBeInTheDocument();
    expect(screen.getByTestId('checkout-summary')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '0원 결제하기' })).toBeDisabled();
  });

  test('T-CK-LOAD 상품을 읽는 동안에는 결제 버튼이 꺼져 있고 0원 결제하기가 보이지 않는다(R16-01)', async () => {
    mocks.search = new URLSearchParams('courseId=7&productId=71');
    mocks.getCourseProducts.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<CheckoutPage />);
    const button = await screen.findByRole('button', {
      name: '상품을 불러오는 중이에요',
    });
    expect(button).toBeDisabled();
    expect(screen.queryByRole('button', { name: '0원 결제하기' })).toBeNull();
  });

  test('편차 닫기: imageUrl 이 있으면 그 그림, 없으면 시안 에셋 그림이다', async () => {
    mocks.getCourseProducts.mockResolvedValue([
      { ...PRODUCTS[1], imageUrl: 'https://x/p.webp' },
    ]);
    renderWithProviders(<CheckoutPage />);
    await waitFor(() =>
      expect(
        screen.getByTestId('checkout-product-image').getAttribute('src')
      ).toBe('https://x/p.webp')
    );
  });
});

describe('결제 장애 문구(시안 E-CHK-1·2·4, D7-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.search = new URLSearchParams('courseId=7&productId=71');
    mocks.getCourseProducts.mockResolvedValue(PRODUCTS);
    mocks.createCourseOrder.mockResolvedValue(ORDER);
  });

  test('T-EDG-CHK-1 토스 실패로 돌아오면 사유 한 줄과 "다시 결제" 버튼, 같은 금액이 남는다', async () => {
    mocks.search = new URLSearchParams(
      'courseId=7&productId=71&ref=FRIEND1&code=PAY_PROCESS_CANCELED'
    );
    renderWithProviders(<CheckoutPage />);
    expect(await screen.findByTestId('checkout-error')).toHaveTextContent(
      '결제를 취소했어요'
    );
    expect(
      await screen.findByRole('button', { name: '280,000원 다시 결제' })
    ).toBeEnabled();
    expect(screen.getByTestId('checkout-code')).toHaveTextContent('FRIEND1');
  });

  test('T-EDG-CHK-1c 상품 정보를 못 불러오면 "불러오지 못했어요 · 다시" 카드와 "다시 결제" 안내가 보인다', async () => {
    mocks.getCourseProducts.mockRejectedValue(new Error('500'));
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('불러오지 못했어요 · 다시')
    ).toBeInTheDocument();
    expect(screen.getByText(/다시 결제해 주세요/)).toBeInTheDocument();
    expect(screen.queryByText('결제가 끝나지 않았어요')).toBeNull();
  });

  test('T-EDG-CHK-1b 실패 코드가 없으면 실패 카드도 "다시 결제" 도 없다(거절 경로)', async () => {
    renderWithProviders(<CheckoutPage />);
    await screen.findByRole('button', { name: '280,000원 결제하기' });
    expect(screen.queryByTestId('checkout-error')).toBeNull();
  });

  test('T-EDG-CHK-2 오프라인이면 "확인 중이에요" 를 보이고 결제 버튼을 잠근다', async () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get');
    online.mockReturnValue(false);
    renderWithProviders(<CheckoutPage />);
    expect(await screen.findByTestId('checkout-wait')).toHaveTextContent(
      '확인 중이에요'
    );
    expect(
      screen.getByRole('button', { name: '280,000원 결제하기' })
    ).toBeDisabled();
    online.mockRestore();
  });

  test('T-EDG-CHK-4 쓸 수 없는 친구 코드는 코드 칸 아래 한 줄을 보이고 정가로 다시 주문한다', async () => {
    mocks.search = new URLSearchParams('courseId=7&productId=71&ref=OLD');
    mocks.createCourseOrder
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 409, data: { code: 'SHARE_CODE_EXPIRED' } },
      })
      .mockResolvedValueOnce(ORDER);
    renderWithProviders(<CheckoutPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    );
    expect(
      await screen.findByTestId('checkout-code-problem')
    ).toHaveTextContent('이 코드는 쓸 수 없어요');
    await waitFor(() =>
      expect(mocks.createCourseOrder).toHaveBeenLastCalledWith({
        courseId: 7,
        productId: 71,
      })
    );
  });

  test('T-EDG-CHK-4b 코드와 무관한 주문 실패는 코드 문구 없이 실패 카드만 보인다', async () => {
    mocks.search = new URLSearchParams('courseId=7&productId=71&ref=OK');
    mocks.createCourseOrder.mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { code: 'INTERNAL_SERVER_ERROR' } },
    });
    renderWithProviders(<CheckoutPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    );
    expect(await screen.findByTestId('checkout-error')).toBeInTheDocument();
    expect(screen.queryByTestId('checkout-code-problem')).toBeNull();
  });
});
