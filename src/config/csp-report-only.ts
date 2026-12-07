/**
 * D7-12: Content-Security-Policy-Report-Only 만 건다. 차단(Content-Security-Policy)은 걸지 않는다.
 *
 * 출처 목록은 dev 가 지금 브라우저에서 실제로 부르는 주소를 재서 만들었다
 * (2026-12-07, 공개·학생·선생님 화면 8곳을 헤드리스로 열어 요청 출처를 모음.
 *  결과 = docs/구현현황.md 수정 9회차 절, 원본 csp-origins.json).
 *  - 스타일시트·글꼴: https://cdn.jsdelivr.net (Wanted Sans)
 *  - 이미지: R2 공개 버킷 (노트·방 이미지)
 * API 호출은 브라우저가 같은 출처의 BFF(/api/v1/...)만 부르므로 connect-src 는 'self' 다.
 * 사진 올리기는 presigned PUT 으로 R2 에 바로 올리므로 connect-src 에 R2 를 더한다.
 *
 * 아직 측정하지 못한 서드파티(결제 SDK, 분석·광고 픽셀, 영상 임베드)는 일부러 넣지 않았다.
 * Report-Only 라 화면은 그대로 동작하고, 위반 보고로 빠진 출처를 보고 나서 넣는다.
 */
export const CSP_R2_HOST = 'https://32cd2fa416bea795bf67cbf65411103b.r2.cloudflarestorage.com';
export const CSP_FONT_CDN = 'https://cdn.jsdelivr.net';

export const buildCspReportOnly = (): string =>
  [
    "default-src 'self'",
    // Next.js 가 넣는 인라인 부트스트랩 스크립트·스타일 때문에 'unsafe-inline' 이 필요하다(차단 전환 시 nonce 로 바꾼다).
    "script-src 'self' 'unsafe-inline'",
    `style-src 'self' 'unsafe-inline' ${CSP_FONT_CDN}`,
    `font-src 'self' data: ${CSP_FONT_CDN}`,
    `img-src 'self' data: blob: ${CSP_R2_HOST}`,
    `media-src 'self' blob: ${CSP_R2_HOST}`,
    `connect-src 'self' ${CSP_R2_HOST}`,
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

export const CSP_REPORT_ONLY_HEADER = {
  key: 'Content-Security-Policy-Report-Only',
  value: buildCspReportOnly(),
} as const;
