import mockRouter from 'next-router-mock';

import { renderWithProviders } from '@/tests/utils';
import {
  act,
  configure,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutPage } from './checkout-pages';

// CI 러너에서 전체 시험을 병렬로 돌리면 findBy 기본 1초 안에 못 그려 장애 문구 시험 3건이 흔들린다(2026-12-09 PR #848).
// 로컬 단독·폴더 실행은 통과하므로 코드 결함이 아니라 대기 시간 문제다. 이 파일만 5초로 늘린다.
configure({ asyncUtilTimeout: 5000 });

const mocks = vi.hoisted(() => ({
  getCourseProducts: vi.fn(),
  createCourseOrder: vi.fn(),
  search: new URLSearchParams('courseId=7&productId=71'),
  sessionStatus: 'authenticated' as 'authenticated' | 'unauthenticated',
  couponCheck: vi.fn(),
  couponRedeem: vi.fn(),
  library: vi.fn(),
  couponReissue: vi.fn(),
  loadOffers: vi.fn(),
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({ status: mocks.sessionStatus }),
}));
vi.mock('../hooks/use-sales-offers', () => ({
  loadSalesOffers: mocks.loadOffers,
}));
vi.mock('../api/ebook-coupon.repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/ebook-coupon.repository')>()),
  ebookCouponRepository: {
    check: mocks.couponCheck,
    redeem: mocks.couponRedeem,
    requestReissue: mocks.couponReissue,
  },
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
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: { library: (...args: unknown[]) => mocks.library(...args) },
}));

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

// 앞 시험이 중간에 실패해도 다음 시험이 물려받지 않게 모의 값·응답 대기열·저장소를 시험마다 처음으로 돌린다.
// vi.resetAllMocks 는 쓰지 않는다. 공통 준비(tests/setup.ts)의 ResizeObserver 모의 반환값까지 지운다.
const resetMocks = () => {
  // 결제 시험은 시험 키가 있는 빌드(스테이징)를 기준으로 한다. 키가 없는 빌드는 T-CK-NOKEY 가 따로 본다.
  vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', 'test_ck_unit');
  for (const mock of Object.values(mocks)) {
    if (vi.isMockFunction(mock)) mock.mockReset();
  }
  window.sessionStorage.clear();
  mocks.search = new URLSearchParams('courseId=7&productId=71');
  mocks.sessionStatus = 'authenticated';
  mocks.loadOffers.mockResolvedValue({ program: null, ebook: null });
  mocks.getCourseProducts.mockResolvedValue(PRODUCTS);
  mocks.createCourseOrder.mockResolvedValue(ORDER);
};
// navigator.onLine 같은 spy 는 실패한 시험에서도 여기서 되돌린다.
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('결제 화면 틀 (FDD 3.0.7 §19.9, T-FRM-13·14)', () => {
  beforeEach(resetMocks);

  test('T-FRM-0 모의 초기화가 공통 준비의 ResizeObserver 모의를 지우지 않는다', () => {
    const observer = new window.ResizeObserver(() => {});
    expect(observer.observe).toBeTypeOf('function');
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
    // 시안 checkout.html `.pd`: 그림과 글 사이 16px
    expect(card.firstElementChild).toHaveClass('gap-4');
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
    expect(
      await screen.findByText('상품 주소를 확인해 주세요')
    ).toBeInTheDocument();
    expect(screen.getByTestId('checkout-form')).toBeInTheDocument();
    expect(screen.getByTestId('checkout-summary')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '0원 결제하기' })).toBeDisabled();
  });

  test('T-CK-LOAD2 상품 주소 없이 판매 상품을 찾는 동안에는 0원이 아니라 불러오는 중이고 결제 버튼은 꺼져 있다', async () => {
    mocks.search = new URLSearchParams('');
    mocks.loadOffers.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<CheckoutPage />);
    const button = await screen.findByRole('button', {
      name: '상품을 불러오는 중이에요',
    });
    expect(button).toBeDisabled();
    expect(screen.queryByRole('button', { name: '0원 결제하기' })).toBeNull();
    expect(screen.getByTestId('checkout-summary')).not.toHaveTextContent('0원');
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
  beforeEach(resetMocks);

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
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    renderWithProviders(<CheckoutPage />);
    expect(await screen.findByTestId('checkout-wait')).toHaveTextContent(
      '확인 중이에요'
    );
    expect(
      await screen.findByRole('button', { name: '280,000원 결제하기' })
    ).toBeDisabled();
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

const couponError = (code: string) => ({
  isAxiosError: true,
  response: { status: 409, data: { code } },
});

describe('이론편 쿠폰·비회원 로그인·기본 상품 (M10·M96·A035·A036·A210, PRD AC-63d~h·z)', () => {
  beforeEach(() => {
    resetMocks();
    mocks.search = new URLSearchParams('courseId=7&productId=70');
  });

  test('A035 전자책은 시안 이름과 "PDF · 내 서재에 바로" 줄을 보이고 58일은 "선생님 확인 뒤 시작" 줄을 보인다', async () => {
    renderWithProviders(<CheckoutPage />);
    const card = await screen.findByTestId('checkout-product');
    await waitFor(() =>
      expect(card).toHaveTextContent('당신은 1등급을 원하지 않는다 · 이론편')
    );
    expect(card).toHaveTextContent('PDF · 내 서재에 바로');
    fireEvent.click(screen.getByRole('radio', { name: /관리형/ }));
    await waitFor(() => expect(card).toHaveTextContent('58일 프로그램 5기'));
    expect(card).toHaveTextContent('선생님 확인 뒤 시작 · 시작 전 전액 환불');
  });

  test('M10 비회원은 결제 화면 안에서 로그인 버튼을 보고, 누르면 같은 상품 결제로 돌아오는 주소로 간다', async () => {
    mocks.sessionStatus = 'unauthenticated';
    renderWithProviders(<CheckoutPage />);
    const login = await screen.findByTestId('checkout-login');
    expect(login.getAttribute('href')).toBe(
      `/login?redirect=${encodeURIComponent('/checkout?courseId=7&productId=70')}`
    );
    expect(screen.queryByRole('button', { name: /결제하기/ })).toBeNull();
  });

  test('시안 기본 상품: 주소에 상품이 없으면 판매 중인 전자책 이론편으로 결제 화면을 연다 (M04·M94)', async () => {
    mocks.search = new URLSearchParams('p=ebook');
    mocks.loadOffers.mockResolvedValue({
      program: { courseId: 8, productId: 81, price: 280000 },
      ebook: { courseId: 7, productId: 70, price: 99000 },
    });
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByRole('button', { name: '99,000원 결제하기' })
    ).toBeInTheDocument();
    expect(mocks.getCourseProducts).toHaveBeenCalledWith(7);
  });

  test('AC-63g 쿠폰 실패 5종은 칸 아래에 시안 문구로 보이고 정가 결제 단추는 그대로 눌린다', async () => {
    const cases: Array<[string, string]> = [
      ['EBOOK_COUPON_NOT_FOUND', '없는 쿠폰이에요'],
      ['EBOOK_COUPON_EXPIRED', '기한이 지났어요'],
      ['EBOOK_COUPON_USED', '이미 쓴 쿠폰이에요'],
      ['EBOOK_COUPON_OTHER_ACCOUNT', '다른 계정에서 쓴 쿠폰이에요'],
      ['EBOOK_COUPON_RATE_LIMITED', '잠시 뒤 다시 입력해 주세요'],
    ];
    renderWithProviders(<CheckoutPage />);
    const input = await screen.findByLabelText('쿠폰 번호 12자리');
    for (const [code, text] of cases) {
      mocks.couponCheck.mockRejectedValueOnce(couponError(code));
      fireEvent.change(input, { target: { value: 'K7MQX4PR9HTB' } });
      fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
      await waitFor(() =>
        expect(screen.getByTestId('checkout-coupon-message')).toHaveTextContent(
          text
        )
      );
    }
    expect(
      screen.getByRole('button', { name: '99,000원 결제하기' })
    ).toBeEnabled();
  });

  test('A210 기한 지남·이미 씀이면 "쿠폰 다시 받기"가 보이고 누르면 요청만 보낸다(메일은 보내지 않는다)', async () => {
    mocks.couponCheck.mockRejectedValue(couponError('EBOOK_COUPON_EXPIRED'));
    mocks.couponReissue.mockResolvedValue(undefined);
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQX4PR9HTB' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    fireEvent.click(await screen.findByTestId('checkout-coupon-reissue'));
    await waitFor(() => expect(mocks.couponReissue).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByTestId('checkout-coupon-reissue-note')
    ).toHaveTextContent('새 쿠폰을 요청했어요');
  });

  test('A036·M96 쿠폰이 맞으면 0원·결제 수단 없음·"결제 없이 담기"가 되고 누르면 결제사 없이 완료 화면으로 간다', async () => {
    mocks.couponCheck.mockResolvedValue(undefined);
    mocks.couponRedeem.mockResolvedValue(undefined);
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'k7mq x4pr 9htb' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    const submit = await screen.findByTestId('checkout-free-submit');
    expect(submit).toHaveTextContent('결제 없이 담기');
    expect(mocks.couponCheck).toHaveBeenCalledWith('K7MQ-X4PR-9HTB');
    expect(screen.queryByTestId('checkout-methods')).toBeNull();
    expect(screen.getByTestId('checkout-summary')).toHaveTextContent('0원');
    fireEvent.click(submit);
    await waitFor(() =>
      expect(mocks.couponRedeem).toHaveBeenCalledWith(
        7,
        'K7MQ-X4PR-9HTB',
        expect.any(AbortSignal)
      )
    );
    expect(mocks.createCourseOrder).not.toHaveBeenCalled();
  });

  test('E-CPN 담기 저장이 실패하면 "다시 받기" 단추로 바뀌고 주문은 만들어지지 않았다고 알린다', async () => {
    mocks.couponCheck.mockResolvedValue(undefined);
    mocks.couponRedeem.mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { code: 'INTERNAL_SERVER_ERROR' } },
    });
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQX4PR9HTB' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    fireEvent.click(await screen.findByTestId('checkout-free-submit'));
    expect(await screen.findByTestId('checkout-free-submit')).toHaveTextContent(
      '다시 받기'
    );
    expect(await screen.findByTestId('checkout-free-note')).toHaveTextContent(
      '받기를 끝내지 못했어요. 주문은 만들어지지 않았어요. 같은 쿠폰으로 다시 받을 수 있어요.'
    );
  });

  test('ce=paste 붙여 넣은 코드의 띄어쓰기·소문자를 맞추면 그 사실을 알린다, 이미 맞는 코드면 알리지 않는다', async () => {
    mocks.couponCheck.mockResolvedValue(undefined);
    renderWithProviders(<CheckoutPage />);
    const input = await screen.findByLabelText('쿠폰 번호 12자리');
    fireEvent.change(input, { target: { value: 'k7mq x4pr 9htb' } });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    await waitFor(() =>
      expect(screen.getByTestId('checkout-coupon-message')).toHaveTextContent(
        '붙여 넣은 코드의 띄어쓰기와 소문자를 맞췄어요 · 실전편 메일 신청자 무료'
      )
    );
  });

  test('ce=paste 거절: 이미 맞는 코드를 넣으면 맞췄다는 말 없이 기본 안내가 보인다', async () => {
    mocks.couponCheck.mockResolvedValue(undefined);
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQ-X4PR-9HTB' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    await waitFor(() =>
      expect(screen.getByTestId('checkout-coupon-message')).toHaveTextContent(
        '메일 링크로 들어와 자동 적용됐어요'
      )
    );
    expect(screen.getByTestId('checkout-coupon-message')).not.toHaveTextContent(
      '맞췄어요'
    );
  });

  test('ce=timeout 담기가 10초 넘도록 끝나지 않으면 요청을 끊고 "다시 받기"를 보이며, 다시 누르면 새 요청 하나만 나간다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mocks.couponCheck.mockResolvedValue(undefined);
      const signals: AbortSignal[] = [];
      mocks.couponRedeem.mockImplementationOnce(
        (_course: number, _code: string, signal: AbortSignal) => {
          signals.push(signal);
          return new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () =>
              reject(new Error('aborted'))
            );
          });
        }
      );
      mocks.couponRedeem.mockResolvedValueOnce(undefined);
      renderWithProviders(<CheckoutPage />);
      fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
        target: { value: 'K7MQX4PR9HTB' },
      });
      fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
      fireEvent.click(await screen.findByTestId('checkout-free-submit'));
      expect(screen.queryByTestId('checkout-free-note')).toBeNull();
      expect(screen.getByTestId('checkout-free-submit')).toBeDisabled();
      await act(async () => {
        vi.advanceTimersByTime(10_500);
      });
      expect(signals[0]?.aborted).toBe(true);
      expect(screen.getByTestId('checkout-free-note')).toHaveTextContent(
        '처리가 오래 걸리고 있어요. 아직 주문은 만들어지지 않았어요.'
      );
      const retry = screen.getByTestId('checkout-free-submit');
      expect(retry).toBeEnabled();
      expect(retry).toHaveTextContent('다시 받기');
      expect(mocks.couponRedeem).toHaveBeenCalledTimes(1);
      fireEvent.click(retry);
      await act(async () => {
        await Promise.resolve();
      });
      expect(mocks.couponRedeem).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  const timeoutThenUsed = async (library: unknown[]) => {
    mockRouter.setCurrentUrl('/checkout');
    mocks.library.mockResolvedValue(library);
    mocks.couponCheck.mockResolvedValue(undefined);
    mocks.couponRedeem.mockImplementationOnce(
      (_course: number, _code: string, signal: AbortSignal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        })
    );
    mocks.couponRedeem.mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { code: 'EBOOK_COUPON_USED' } },
    });
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQX4PR9HTB' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    fireEvent.click(await screen.findByTestId('checkout-free-submit'));
    await act(async () => {
      vi.advanceTimersByTime(10_500);
    });
    fireEvent.click(screen.getByTestId('checkout-free-submit'));
    await act(async () => {
      await Promise.resolve();
    });
  };

  test('ce=timeout 끊은 뒤 다시 받기가 "이미 쓴 쿠폰"이어도 서재에 책이 실제로 있으면 완료 화면으로 간다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await timeoutThenUsed([{ ebookId: 7 }]);
      await waitFor(() =>
        expect(mockRouter.asPath).toBe('/pay-done?type=ebook&free=1')
      );
    } finally {
      vi.useRealTimers();
    }
  });

  test('ce=timeout 거절: 서재가 비어 있으면 완료로 보내지 않고 이미 쓴 쿠폰이라고 알린다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await timeoutThenUsed([]);
      expect(mockRouter.asPath).not.toBe('/pay-done?type=ebook&free=1');
      expect(await screen.findByText(/이미 쓴 쿠폰이에요/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test('ce=login 쿠폰 번호를 적은 비회원은 로그인 안내와 "카카오로 로그인"을 본다', async () => {
    mocks.sessionStatus = 'unauthenticated';
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQX4PR9HTB' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    expect(await screen.findByTestId('checkout-login')).toHaveTextContent(
      '카카오로 로그인'
    );
    expect(screen.getByTestId('checkout-login-note')).toHaveTextContent(
      '쿠폰이 그대로 적용돼요'
    );
    expect(mocks.couponCheck).not.toHaveBeenCalled();
  });

  test('AC-83h 58일 상품에는 쿠폰 칸 대신 "쿠폰 없이 결제해요" 안내가 보인다', async () => {
    mocks.search = new URLSearchParams('courseId=7&productId=71');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByTestId('checkout-coupon-policy')
    ).toHaveTextContent('58일 프로그램은 쿠폰 없이 결제해요');
    expect(screen.queryByTestId('checkout-coupon')).toBeNull();
    // 디자인 비교 D7: 안내 본문은 옅은 회색이 아니라 본문색(시안 checkout.html .msg)
    expect(screen.getByText(/실전편 메일 쿠폰은/)).toHaveClass(
      'text-text-main'
    );
    // 시안 대조: 상품·금액 줄은 본문 보조색(ink-2), 상품 부제는 굵게, 폰 제목 28px
    expect(screen.getByText('상품').parentElement).toHaveClass('text-gray-10');
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass(
      'max-shell:text-odok-ptitle'
    );
    expect(screen.getByText(/선생님 확인 뒤 시작/)).toHaveClass(
      'font-caption-heading'
    );
  });
});

describe('결제 시험 키가 없는 빌드(운영)', () => {
  beforeEach(() => {
    resetMocks();
    vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', '');
  });

  test.each(['', 'live_ck_unit'])(
    'T-CK-NOKEY-1 키(%s)가 시험 키가 아니면 결제 단추 자리에 준비 중이 보이고 주문 요청이 나가지 않는다',
    async (key) => {
      vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', key);
      renderWithProviders(<CheckoutPage />);
      await screen.findByTestId('checkout-choice');
      const button = screen.getByRole('button', {
        name: '결제를 준비하고 있어요',
      });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(screen.queryByRole('button', { name: /결제하기/ })).toBeNull();
      expect(mocks.createCourseOrder).not.toHaveBeenCalled();
      expect(screen.queryByText(/결제 키|시험 모듈/)).toBeNull();
    }
  );

  test('T-CK-NOKEY-2 비회원에게도 결제용 로그인 대신 준비 중을 보인다', async () => {
    mocks.sessionStatus = 'unauthenticated';
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByRole('button', { name: '결제를 준비하고 있어요' })
    ).toBeDisabled();
    expect(screen.queryByTestId('checkout-login')).toBeNull();
  });

  test('T-CK-NOKEY-3 쿠폰 0원 담기는 결제가 아니라서 그대로 된다', async () => {
    mocks.search = new URLSearchParams('courseId=7&productId=70');
    mocks.couponCheck.mockResolvedValue(undefined);
    mocks.couponRedeem.mockResolvedValue(undefined);
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQX4PR9HTB' },
    });
    fireEvent.click(screen.getByTestId('checkout-coupon-apply'));
    fireEvent.click(await screen.findByTestId('checkout-free-submit'));
    await waitFor(() => expect(mocks.couponRedeem).toHaveBeenCalledTimes(1));
  });

  test('T-CK-NOKEY-4 비회원이 쿠폰 번호를 적으면 로그인 길은 남는다', async () => {
    mocks.sessionStatus = 'unauthenticated';
    mocks.search = new URLSearchParams('courseId=7&productId=70');
    renderWithProviders(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText('쿠폰 번호 12자리'), {
      target: { value: 'K7MQX4PR9HTB' },
    });
    expect(await screen.findByTestId('checkout-login')).toHaveTextContent(
      '카카오로 로그인'
    );
  });
});
