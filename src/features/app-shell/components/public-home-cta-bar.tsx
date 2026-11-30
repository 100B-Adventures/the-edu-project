import Link from 'next/link';

/**
 * 비회원 홈 아래 고정 CTA 막대(시안 v3.0.3 home.html:284·86-88·123, FDD §19.5 ⑤ X11).
 * 1023 이하에서만 보이고 아래 탭 막대 위에 쌓인다. 문구·버튼은 시안 그대로.
 */
export const PublicHomeCtaBar = () => (
  <div
    className="bg-public-paper border-public-line shell:hidden fixed right-0 left-0 z-(--z-layer-chrome) flex gap-2 border-t px-4 py-2.5"
    data-testid="public-home-cta"
    style={{
      bottom:
        'calc(var(--spacing-odok-tabbar-height) + env(safe-area-inset-bottom))',
    }}
  >
    <Link
      href="/library"
      className="h-public-cta-height border-gray-12 bg-gray-white text-gray-12 rounded-pill flex flex-1 items-center justify-center border-precision font-extrabold"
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
