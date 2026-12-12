import Link from 'next/link';

/**
 * 비회원 홈 아래 고정 CTA 막대(시안 3.1.9 home.html `.mbar`: 떠 있는 둥근 막대, D-155).
 * 시안은 폭과 상관없이 홈 아래에 떠 있고(1280 캡처에도 있음) 홈에는 아래 탭 막대가 없다. 문구·버튼은 시안 그대로.
 */
export const PublicHomeCtaBar = () => (
  <div
    className="bg-public-paper border-public-line fixed left-1/2 z-(--z-layer-chrome) flex w-[min(35rem,calc(100%-2rem))] -translate-x-1/2 gap-2 rounded-full border p-2 shadow-[0_12px_32px_rgba(22,24,28,0.14)]"
    data-testid="public-home-cta"
    style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
  >
    <Link
      href="/ebook"
      className="h-public-cta-height border-gray-12 bg-gray-white text-gray-12 rounded-pill border-precision flex flex-1 items-center justify-center font-extrabold"
    >
      전자책
    </Link>
    <Link
      href="/level"
      className="h-public-cta-height bg-orange-9 text-gray-white rounded-pill flex flex-1 items-center justify-center font-extrabold"
    >
      레벨 테스트 받기
    </Link>
  </div>
);
