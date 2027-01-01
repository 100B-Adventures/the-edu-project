import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { trackSignUpConversion } from './conversions';
import {
  FIRST_TOUCH_KEEP_MS,
  captureFirstTouch,
  firstTouchParams,
} from './first-touch';
import {
  resetFunnelSession,
  syncFunnelMember,
  trackBeginCheckout,
  trackConceptNoteSave,
  trackLevelTestStart,
  trackLevelTestSubmit,
  trackPurchase,
  trackReviewSubmit,
  trackSolveSubmit,
  trackViewItem,
} from './funnel';
import { markImpersonation } from './impersonation-mark';

const gtag = vi.fn();
const fbq = vi.fn();
const karrot = vi.fn();
const product = { productId: 2, price: 280000, planType: 'MANAGED' };

const visit = (url: string) => window.history.replaceState(null, '', url);

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.clearAllMocks();
  visit('/');
  window.gtag = gtag;
  window.fbq = fbq;
  window.karrotPixel = { track: karrot };
});

afterEach(() => {
  delete window.gtag;
  delete window.fbq;
  delete window.karrotPixel;
});

const calls: Array<[string, () => void]> = [
  ['view_item', () => trackViewItem('program', product)],
  ['begin_checkout', () => trackBeginCheckout(41, product)],
  ['purchase', () => trackPurchase(41, product)],
  ['solve_submit', () => trackSolveSubmit()],
  ['concept_note_save', () => trackConceptNoteSave()],
  ['review_submit', () => trackReviewSubmit(7, 2)],
  ['level_test_start', () => trackLevelTestStart(5)],
  ['level_test_submit', () => trackLevelTestSubmit(5)],
];

describe('퍼널 이벤트', () => {
  it.each(calls)('%s 는 두 번 불러도 GA4 에 한 번만 간다', (name, send) => {
    send();
    send();
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag.mock.calls[0]?.slice(0, 2)).toEqual(['event', name]);
    expect(fbq).not.toHaveBeenCalled();
    expect(karrot).not.toHaveBeenCalled();
  });

  it.each(calls)('%s 는 대신 보기 상태에서 보내지 않는다', (_, send) => {
    markImpersonation(Date.now() + 60_000);
    send();
    expect(gtag).not.toHaveBeenCalled();
  });

  it.each(calls)('%s 는 gtag 가 던져도 화면으로 새지 않는다', (_, send) => {
    gtag.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    expect(send).not.toThrow();
  });

  it('gtag 가 아직 없으면 보낸 것으로 적지 않는다', () => {
    delete window.gtag;
    trackPurchase(41, product);
    window.gtag = gtag;
    trackPurchase(41, product);
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it('구매는 주문 번호와 서버 금액을 GA4 권장 모양으로 싣는다', () => {
    trackPurchase(41, product);
    expect(gtag).toHaveBeenCalledWith('event', 'purchase', {
      transaction_id: '41',
      currency: 'KRW',
      value: 280000,
      items: [
        { item_id: '2', item_category: 'MANAGED', price: 280000, quantity: 1 },
      ],
    });
  });

  it.each([
    ['program', () => trackViewItem('program', product), 'view_item'],
    ['checkout', () => trackViewItem('checkout', product), 'view_item'],
    ['checkout', () => trackBeginCheckout(41, product), 'begin_checkout'],
  ])('%s 화면 구분을 item_list_name 에 싣는다', (screen, send, name) => {
    send();
    expect(gtag).toHaveBeenCalledWith(
      'event',
      name,
      expect.objectContaining({
        items: [expect.objectContaining({ item_list_name: screen })],
      })
    );
  });

  it('0원 주문은 구매로 보내지 않는다', () => {
    trackPurchase(41, { ...product, price: 0 });
    expect(gtag).not.toHaveBeenCalled();
  });

  it('회독 이벤트는 회차만 싣고 문제 번호를 싣지 않는다', () => {
    trackReviewSubmit(987654, 3);
    expect(gtag).toHaveBeenCalledWith('event', 'review_submit', {
      review_no: 3,
    });
  });
});

describe('같은 탭에서 회원이 바뀔 때', () => {
  const study = () => {
    trackSolveSubmit();
    trackConceptNoteSave();
  };
  const sent = () => gtag.mock.calls.map((call) => call[1]);
  const both = ['solve_submit', 'concept_note_save'];

  it('로그아웃하면 둘째 사람의 풀이·노트도 센다', () => {
    syncFunnelMember(11);
    study();
    resetFunnelSession();
    syncFunnelMember(12);
    study();
    expect(sent()).toEqual([...both, ...both]);
  });

  it('로그아웃 없이 회원이 바뀌어도 다시 세고, 회원 번호는 싣지 않는다', () => {
    syncFunnelMember(900001);
    study();
    syncFunnelMember(900002);
    study();
    expect(sent()).toEqual([...both, ...both]);
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/90000[12]/);
  });

  it('같은 회원을 다시 읽으면 다시 세지 않고, 구매 기록은 남긴다', () => {
    syncFunnelMember(11);
    study();
    trackPurchase(41, product);
    syncFunnelMember(11);
    study();
    resetFunnelSession();
    trackPurchase(41, product);
    expect(sent()).toEqual([...both, 'purchase']);
  });
});

describe('첫 유입 보관', () => {
  it.each(['01012345678', '010-1234-5678', '821012345678'])(
    '전화번호 모양 %s 은 버린다',
    (phone) => {
      visit(`/?utm_content=${phone}&utm_source=meta`);
      expect(firstTouchParams()).toEqual({ first_utm_source: 'meta' });
    }
  );

  it('짧은 숫자와 글자가 섞인 값은 남긴다', () => {
    visit('/?utm_content=2027-0102&utm_campaign=v3.1.11-h1');
    expect(firstTouchParams()).toEqual({
      first_utm_content: '2027-0102',
      first_utm_campaign: 'v3.1.11-h1',
    });
  });

  it('utm 다섯 칸만 적고 다른 주소로 옮겨도 이벤트와 가입에 붙인다', () => {
    visit(
      '/program?utm_source=meta&utm_medium=paid_social&utm_campaign=v3.1.11-h1&utm_content=h1-a&utm_term=t_1&token=secret&email=a%40b.com'
    );
    captureFirstTouch();
    visit('/select-role');
    const expected = {
      first_utm_source: 'meta',
      first_utm_medium: 'paid_social',
      first_utm_campaign: 'v3.1.11-h1',
      first_utm_content: 'h1-a',
      first_utm_term: 't_1',
    };

    trackLevelTestStart(1);
    trackSignUpConversion('kakao', 'ROLE_STUDENT');

    expect(gtag).toHaveBeenCalledWith('event', 'level_test_start', expected);
    expect(gtag).toHaveBeenCalledWith('event', 'sign_up', {
      method: 'kakao',
      ...expected,
    });
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/secret|a@b\.com/);
  });

  it('규칙 밖의 값(메일·한글·60자 초과)은 적지 않는다', () => {
    visit(
      `/?utm_source=a%40b.com&utm_medium=%ED%99%8D%EA%B8%B8%EB%8F%99&utm_campaign=${'x'.repeat(61)}&utm_content=ok`
    );
    expect(firstTouchParams()).toEqual({ first_utm_content: 'ok' });
  });

  it('먼저 들어온 유입이 30일 동안 이기고, 지나면 새 유입을 적는다', () => {
    visit('/?utm_source=daangn');
    captureFirstTouch(1_000);
    visit('/?utm_source=meta');
    expect(firstTouchParams(2_000)).toEqual({ first_utm_source: 'daangn' });
    expect(firstTouchParams(1_000 + FIRST_TOUCH_KEEP_MS)).toEqual({
      first_utm_source: 'meta',
    });
  });

  it('저장소의 깨진 값은 없는 것으로 본다', () => {
    window.localStorage.setItem('odok.first-touch', '{');
    expect(firstTouchParams()).toEqual({});
  });
});
