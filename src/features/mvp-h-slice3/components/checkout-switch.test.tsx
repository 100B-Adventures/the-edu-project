import { renderWithProviders } from '@/tests/utils';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutPage } from './checkout-pages';

configure({ asyncUtilTimeout: 5000 });

const mocks = vi.hoisted(() => ({
  getCourseProducts: vi.fn(),
  search: new URLSearchParams(''),
  loadOffers: vi.fn(),
  createCourseOrder: vi.fn(),
  status: 'unauthenticated' as string,
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({ status: mocks.status }),
}));
vi.mock('../hooks/use-sales-offers', () => ({
  loadSalesOffers: mocks.loadOffers,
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

const EBOOK = [
  { productId: 8, planType: 'SELF_PACED', price: 99000, best: true },
  { productId: 80, planType: 'SELF_PACED', price: 129000 },
];
const PROGRAM = [{ productId: 9, planType: 'MANAGED', price: 280000 }];

// 시험이 중간에 실패하면 본문 끝의 정리가 안 돌아 시험 키와 결제 모듈이 뒤 시험에 남는다.
afterEach(() => {
  vi.unstubAllEnvs();
  delete (window as unknown as { TossPayments?: unknown }).TossPayments;
});

const summaryText = () => screen.getByTestId('checkout-summary').textContent;

describe('결제 화면 상품 바꾸기: 전자책 ↔ 58일을 오가도 이름·금액이 비지 않는다 (QA F1, #858 P24)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.status = 'unauthenticated';
    mocks.loadOffers.mockResolvedValue({
      ebook: { courseId: 1003, productId: 8, price: 99000 },
      program: { courseId: 1004, productId: 9, price: 280000 },
    });
    mocks.getCourseProducts.mockImplementation((courseId: number) =>
      Promise.resolve(courseId === 1003 ? EBOOK : PROGRAM)
    );
  });

  test('T-F1-1 정상: 주소 없이 열면 전자책 이론편 이름과 99,000원이 보인다', async () => {
    mocks.search = new URLSearchParams('p=ebook');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
  });

  test('T-F1-2 라이브러리 바로 사기: courseId=1003&productId=8 로 열면 이름과 99,000원이 보인다', async () => {
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
  });

  test('T-F1-3 재현: 전자책 → 58일 → 전자책으로 주소만 바뀌어도 마지막 상품의 이름·금액이 맞다', async () => {
    mocks.search = new URLSearchParams('p=ebook');
    const view = renderWithProviders(<CheckoutPage />);
    await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편');

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    expect(await screen.findByText(/58일 프로그램 5기/)).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('280,000원'));

    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    view.rerender(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    expect(summaryText()).not.toContain('0원 ');
  });

  test('T-F1-4 거절: 주소의 productId 가 이 강의 상품이 아니면 이 강의의 대표 상품으로 맞춘다(빈 이름·0원 금지)', async () => {
    mocks.search = new URLSearchParams('courseId=1003&productId=9');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
  });
  test('T-F1-5 주소 우선: 같은 강의에서 상품 80을 고른 뒤 주소가 productId=8 로 바뀌면 8(99,000원)을 보여 준다 (리뷰 1)', async () => {
    mocks.search = new URLSearchParams('courseId=1003');
    const view = renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));

    fireEvent.click(screen.getAllByRole('radio')[1] as HTMLElement);
    await waitFor(() => expect(summaryText()).toContain('129,000원'));

    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    view.rerender(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    expect(summaryText()).not.toContain('129,000원');
  });

  test('T-F1-6 거절 AC-29d: 주문이 돌려준 금액이 화면 금액과 다르면 토스를 부르지 않고 상품을 다시 불러온다 (리뷰 2)', async () => {
    mocks.status = 'authenticated';
    vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', 'test_ck_unit');
    const tossPayments = vi.fn();
    (window as unknown as { TossPayments: unknown }).TossPayments =
      tossPayments;
    mocks.createCourseOrder.mockResolvedValue({
      orderId: 1,
      orderKey: 'k',
      amount: 129000,
      currency: 'KRW',
      planType: 'SELF_PACED',
      courseTitle: 't',
      customerName: 'n',
    });
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    const callsBefore = mocks.getCourseProducts.mock.calls.length;

    fireEvent.click(await screen.findByRole('button', { name: /결제하기/ }));

    expect(await screen.findByText(/금액이 바뀌었어요/)).toBeInTheDocument();
    expect(mocks.createCourseOrder).toHaveBeenCalledTimes(1);
    expect(tossPayments).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mocks.getCourseProducts.mock.calls.length).toBeGreaterThan(
        callsBefore
      )
    );
    expect(summaryText()).toContain('99,000원');
    delete (window as unknown as { TossPayments?: unknown }).TossPayments;
    vi.unstubAllEnvs();
  });

  test('T-F1-7 실패 뒤 복구: 상품 조회가 실패한 뒤 다른 강의로 바꿔 성공하면 실패 안내가 사라진다 (리뷰 5)', async () => {
    mocks.getCourseProducts.mockImplementation((courseId: number) =>
      courseId === 1003
        ? Promise.reject(new Error('down'))
        : Promise.resolve(PROGRAM)
    );
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    const view = renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText(/상품 정보를 불러오지 못했어요/)
    ).toBeInTheDocument();

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('280,000원'));
    expect(screen.queryByText(/불러오지 못했어요/)).not.toBeInTheDocument();
  });
  const orderOf = (amount: number, orderId = 1) => ({
    orderId,
    orderKey: `k${orderId}`,
    amount,
    currency: 'KRW',
    planType: 'SELF_PACED',
    courseTitle: 't',
    customerName: 'n',
  });
  const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((r, j) => {
      resolve = r;
      reject = j;
    });
    return { promise, resolve, reject };
  };
  const armToss = () => {
    vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', 'test_ck_unit');
    const requestPayment = vi.fn().mockResolvedValue(undefined);
    const tossPayments = vi.fn(() => ({
      payment: () => ({ requestPayment }),
    }));
    (window as unknown as { TossPayments: unknown }).TossPayments =
      tossPayments;
    return { tossPayments, requestPayment };
  };
  const disarmToss = () => {
    delete (window as unknown as { TossPayments?: unknown }).TossPayments;
    vi.unstubAllEnvs();
  };

  test('T-F1-8 경합: 금액 불일치 뒤 재조회 응답이 늦게 와도 그 사이 옮긴 다른 강좌 화면을 덮지 않는다 (리뷰 2회차 1)', async () => {
    mocks.status = 'authenticated';
    const toss = armToss();
    mocks.createCourseOrder.mockResolvedValue(orderOf(129000));
    const late = deferred<typeof EBOOK>();
    let ebookCalls = 0;
    mocks.getCourseProducts.mockImplementation((courseId: number) => {
      if (courseId === 1004) return Promise.resolve(PROGRAM);
      ebookCalls += 1;
      return ebookCalls === 1 ? Promise.resolve(EBOOK) : late.promise;
    });
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    const view = renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    fireEvent.click(await screen.findByRole('button', { name: /결제하기/ }));
    await screen.findByText(/금액이 바뀌었어요/);

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('280,000원'));

    late.resolve(EBOOK);
    await new Promise((r) => setTimeout(r, 50));
    expect(summaryText()).toContain('280,000원');
    // 상품이 하나면 고를 것이 없어 선택 칸을 그리지 않는다(시안 checkout.html: 탭은 전자책·58일 둘뿐, 12-19 QA '자율형' 칸 추가).
    expect(screen.queryByTestId('checkout-choice')).toBeNull();
    expect(toss.tossPayments).not.toHaveBeenCalled();
    disarmToss();
  });

  test('T-F1-9 경합: 주문을 만드는 중에 다른 강좌로 옮기면 늦은 응답은 버리고 결제창을 열지 않는다 (리뷰 2회차 2)', async () => {
    mocks.status = 'authenticated';
    const toss = armToss();
    const slow = deferred<ReturnType<typeof orderOf>>();
    mocks.createCourseOrder.mockReturnValue(slow.promise);
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    const view = renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    fireEvent.click(await screen.findByRole('button', { name: /결제하기/ }));
    await waitFor(() =>
      expect(mocks.createCourseOrder).toHaveBeenCalledTimes(1)
    );

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('280,000원'));
    slow.resolve(orderOf(99000));
    await new Promise((r) => setTimeout(r, 50));

    expect(toss.tossPayments).not.toHaveBeenCalled();
    expect(summaryText()).toContain('280,000원');
    disarmToss();
  });

  test('T-F1-10 완료된 주문 뒤 이동: A 주문을 만든 뒤 B 주소로 옮기면 옛 주문을 재사용하지 않고 B 로 새로 주문한다 (리뷰 2회차 2)', async () => {
    mocks.status = 'authenticated';
    const toss = armToss();
    mocks.createCourseOrder.mockImplementation((input: { courseId: number }) =>
      Promise.resolve(
        input.courseId === 1003 ? orderOf(99000, 1) : orderOf(280000, 2)
      )
    );
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    const view = renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    fireEvent.click(await screen.findByRole('button', { name: /결제하기/ }));
    await waitFor(() => expect(toss.requestPayment).toHaveBeenCalledTimes(1));

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('280,000원'));
    fireEvent.click(await screen.findByRole('button', { name: /결제하기/ }));

    await waitFor(() => expect(toss.requestPayment).toHaveBeenCalledTimes(2));
    expect(mocks.createCourseOrder).toHaveBeenCalledTimes(2);
    expect(mocks.createCourseOrder.mock.calls[1]?.[0]).toMatchObject({
      courseId: 1004,
      productId: 9,
    });
    expect(toss.requestPayment.mock.calls[1]?.[0]).toMatchObject({
      amount: { value: 280000 },
    });
    disarmToss();
  });
  const failLateAfterMove = async (rejection: unknown, friend: boolean) => {
    mocks.status = 'authenticated';
    const toss = armToss();
    const slow = deferred<never>();
    mocks.createCourseOrder.mockReturnValue(slow.promise);
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, assign, origin: original.origin },
    });
    mocks.search = new URLSearchParams(
      `courseId=1003&productId=8${friend ? '&ref=FRIEND' : ''}`
    );
    const view = renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    fireEvent.click(await screen.findByRole('button', { name: /결제하기/ }));
    await waitFor(() =>
      expect(mocks.createCourseOrder).toHaveBeenCalledTimes(1)
    );

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    await waitFor(() => expect(summaryText()).toContain('280,000원'));
    slow.reject(rejection);
    await new Promise((r) => setTimeout(r, 50));

    // 오류 표시·재요청·로그인 이동·결제창이 하나도 없어야 한다.
    expect(mocks.createCourseOrder).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/주문을 만들지 못했어요/)).toBeNull();
    expect(screen.queryByText(/이 코드는 쓸 수 없어요/)).toBeNull();
    expect(assign).not.toHaveBeenCalled();
    expect(toss.tossPayments).not.toHaveBeenCalled();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: original,
    });
    disarmToss();
  };

  test('T-F1-11 늦은 실패(SHARE_CODE_EXPIRED): A 주문이 코드 만료로 거절돼도 B 로 옮긴 뒤면 정가 재주문·코드 오류 표시를 하지 않는다 (리뷰 3회차)', async () => {
    await failLateAfterMove(
      new AxiosError('expired', '400', undefined, undefined, {
        status: 400,
        data: { code: 'SHARE_CODE_EXPIRED' },
      } as never),
      true
    );
  });

  test('T-F1-12 늦은 실패(일반): A 주문이 401 로 거절돼도 B 로 옮긴 뒤면 로그인 이동·오류 표시를 하지 않는다 (리뷰 3회차)', async () => {
    await failLateAfterMove(
      new AxiosError('unauth', '401', undefined, undefined, {
        status: 401,
        data: {},
      } as never),
      false
    );
  });
});
