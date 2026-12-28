import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { PayDonePage } from './pay-done-page';

const mocks = vi.hoisted(() => ({
  query: '',
  confirmOrder: vi.fn(),
  program: vi.fn(),
  library: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    confirmOrder: mocks.confirmOrder,
    program: mocks.program,
    library: mocks.library,
  },
}));

describe('결제 완료(시안 pay-done.html)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = 'paymentKey=k&orderId=o&amount=280000';
  });

  test('T-PAYDONE-1 승인 확인 뒤 58일은 영수증 카드·단계·다음 카드·서재 링크를 그린다', async () => {
    mocks.confirmOrder.mockResolvedValue({});
    mocks.program.mockResolvedValue({
      courseTitle: '58일 프로그램',
      status: 'ACTIVE',
      currentDay: 1,
    });
    render(<PayDonePage />);
    const title = await screen.findByRole('heading', {
      name: '58일 프로그램이 시작됐어요',
    });
    // 시안 pay-done.html h1: 모든 폭 32px.
    expect(title).toHaveClass('text-odok-done-title');
    expect(title.className).not.toContain('max-shell:text-');
    expect(screen.getByTestId('pay-done-receipt')).toHaveTextContent(
      '280,000원'
    );
    expect(screen.getByTestId('pay-done-steps').children).toHaveLength(3);
    // FDD PY2: ACTIVE 면 오늘 할 일(내 학습)로 간다.
    expect(screen.getByRole('link', { name: '1일차 보기' })).toHaveAttribute(
      'href',
      '/dashboard/student'
    );
    expect(screen.getByRole('link', { name: '내 서재 보기' })).toHaveAttribute(
      'href',
      '/library'
    );
  });

  test('T-PAYDONE-2 주문 정보가 빠진 주소는 확인 API 를 부르지 않고 오류 화면과 다시 확인 버튼을 보인다', async () => {
    mocks.query = 'amount=280000';
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', {
        name: '결제 확인이 끝나지 않았어요',
      })
    ).toBeInTheDocument();
    expect(mocks.confirmOrder).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: '다시 확인' })
    ).toBeInTheDocument();
  });

  test('T-PAYDONE-3 전자책 결제는 이론편 PDF 내려받기와 내 서재 가기를 보인다 (A041, 시안 pay-done)', async () => {
    mocks.query = 'paymentKey=k&orderId=o&amount=99000&type=ebook';
    mocks.confirmOrder.mockResolvedValue({});
    mocks.library.mockResolvedValue([{ ebookId: 1 }]);
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', {
        name: '이론편이 내 서재에 들어왔어요',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '내 서재 가기' })).toHaveAttribute(
      'href',
      '/library'
    );
    fireEvent.click(screen.getByTestId('pay-done-pdf'));
    expect(mocks.toast).toHaveBeenCalledWith(
      '이론편 PDF 파일은 아직 준비 중이에요 · 본문은 내 서재에서 바로 읽을 수 있어요'
    );
    // 누른 뒤에도 화면은 그대로다.
    expect(
      screen.getByRole('heading', { name: '이론편이 내 서재에 들어왔어요' })
    ).toBeInTheDocument();
  });

  test('T-PAYDONE-4 쿠폰으로 0원 담은 뒤(free=1)는 결제 확인 호출 없이 서재 확인만 하고 "실전편 메일 신청자 무료"를 보인다 (M96)', async () => {
    mocks.query = 'type=ebook&free=1';
    mocks.library.mockResolvedValue([{ ebookId: 1 }]);
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', {
        name: '이론편이 내 서재에 들어왔어요',
      })
    ).toBeInTheDocument();
    expect(screen.getByTestId('pay-done-receipt')).toHaveTextContent(
      '실전편 메일 신청자 무료 · PDF'
    );
    expect(mocks.confirmOrder).not.toHaveBeenCalled();
    // 디자인 비교 D8: 다음 할 일 안내 줄 색은 시안 .nx small(ink-2)
    expect(screen.getByText(/PDF 파일은 준비 중이에요/)).toHaveClass(
      'text-gray-10'
    );
  });
});

describe('결제 완료 이용권 확인(서재에 책이 실제로 있어야 완료)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('T-PAYDONE-5 거절: free=1 인데 서재가 계속 비어 있으면 "들어왔어요"로 넘기지 않고 확인 중에 머문다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mocks.query = 'type=ebook&free=1';
      mocks.library.mockResolvedValue([]);
      render(<PayDonePage />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(mocks.library).toHaveBeenCalledTimes(5);
      expect(
        screen.queryByRole('heading', { name: '이론편이 내 서재에 들어왔어요' })
      ).toBeNull();
      expect(
        screen.getByRole('button', { name: '다시 확인' })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('결제 완료 장애 문구(시안 E-PDN-1·2, D7-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = 'paymentKey=k&orderId=o&amount=280000';
  });

  test('T-EDG-PDN-1 승인 확인 중에는 "처리 중이에요" 를 보인다', async () => {
    mocks.confirmOrder.mockReturnValue(new Promise(() => {}));
    render(<PayDonePage />);
    expect(await screen.findByTestId('slice3-status')).toHaveTextContent(
      '처리 중이에요'
    );
  });

  test('T-379-PDN-EXIT-1 확인 중에도 내 학습으로 나갈 수 있다', async () => {
    mocks.confirmOrder.mockReturnValue(new Promise(() => {}));
    render(<PayDonePage />);
    expect(
      await screen.findByRole('link', { name: '내 학습으로' })
    ).toHaveAttribute('href', '/dashboard/student');
  });

  test('T-379-PDN-EXIT-2 확인 실패에는 주문 내역과 내 학습으로 가는 길이 있다', async () => {
    mocks.confirmOrder.mockRejectedValue({
      isAxiosError: true,
      response: { status: 500 },
    });
    render(<PayDonePage />);
    expect(
      await screen.findByRole('link', { name: '주문 내역 보기' })
    ).toHaveAttribute('href', '/mypage');
    expect(screen.getByRole('link', { name: '내 학습으로' })).toHaveAttribute(
      'href',
      '/dashboard/student'
    );
    expect(
      screen.getByRole('button', { name: '다시 확인' })
    ).toBeInTheDocument();
  });

  test('T-EDG-PDN-1b 등록 확인이 10초 넘게 늦으면 "확인되면 알려 드려요" 와 내 학습으로 버튼을 보인다', async () => {
    // 재조회 간격(2초 x 4)을 기다리지 않도록 window.setTimeout 을 바로 실행으로 바꾼다.
    const realSetTimeout = window.setTimeout.bind(window);
    const timer = vi.spyOn(window, 'setTimeout').mockImplementation(((
      handler: TimerHandler,
      delay?: number
    ) => {
      if (delay === 2000 && typeof handler === 'function') {
        handler();
        return 0;
      }
      return realSetTimeout(handler, delay);
    }) as typeof window.setTimeout);
    try {
      mocks.confirmOrder.mockResolvedValue({});
      mocks.program.mockRejectedValue(new Error('아직 없음'));
      render(<PayDonePage />);
      expect(
        await screen.findByText('확인되면 알려 드려요')
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '내 학습으로' })).toHaveAttribute(
        'href',
        '/dashboard/student'
      );
      expect(mocks.program).toHaveBeenCalledTimes(5);
    } finally {
      timer.mockRestore();
    }
  });

  test('T-EDG-PDN-2 남의 주문(확인 API 404)은 "찾을 수 없어요" 한 장과 내 학습으로 버튼만 보인다', async () => {
    mocks.confirmOrder.mockRejectedValue({
      isAxiosError: true,
      response: { status: 404 },
    });
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', { name: '찾을 수 없어요' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '내 학습으로' })
    ).toBeInTheDocument();
  });

  test('T-EDG-PDN-2b 결제 정보가 하나도 없는 주소도 "찾을 수 없어요", 확인 API 는 부르지 않는다', async () => {
    mocks.query = '';
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', { name: '찾을 수 없어요' })
    ).toBeInTheDocument();
    expect(mocks.confirmOrder).not.toHaveBeenCalled();
  });

  test('T-EDG-PDN-3 서버 5xx 는 찾을 수 없다고 하지 않고 확인이 끝나지 않았다고 말한다', async () => {
    mocks.confirmOrder.mockRejectedValue({
      isAxiosError: true,
      response: { status: 500 },
    });
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', {
        name: '결제 확인이 끝나지 않았어요',
      })
    ).toBeInTheDocument();
  });
});

describe('T-ELM 결제 완료 요소(FDD §20.4.4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = 'paymentKey=k&orderId=o&amount=280000';
  });

  test('T-ELM-PY2 두 상태에서 1일차 보기 목적지가 다르다(ACTIVE 내 학습 · 확인 전 진행표)', async () => {
    mocks.confirmOrder.mockResolvedValue({});
    mocks.program.mockResolvedValue({
      courseTitle: '58일 프로그램',
      status: 'PENDING_TEACHER',
      currentDay: 1,
    });
    render(<PayDonePage />);
    expect(
      await screen.findByRole('link', { name: '1일차 보기' })
    ).toHaveAttribute('href', '/dashboard/student/program');
  });

  test('T-ELM-PY4 확인 전에는 2단계, 시작된 뒤에는 3단계가 강조된다', async () => {
    mocks.confirmOrder.mockResolvedValue({});
    mocks.program.mockResolvedValue({
      courseTitle: '58일 프로그램',
      status: 'PENDING_TEACHER',
      currentDay: 1,
    });
    render(<PayDonePage />);
    const steps = (await screen.findByTestId('pay-done-steps')).children;
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(steps[2]).not.toHaveAttribute('aria-current');
  });

  test('T-ELM-PY3 다시 확인은 연타해도 한 번만 다시 불러온다', async () => {
    mocks.query = 'amount=280000';
    const reload = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, reload },
    });
    try {
      render(<PayDonePage />);
      const button = await screen.findByRole('button', { name: '다시 확인' });
      button.click();
      button.click();
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: original,
      });
    }
  });
});
