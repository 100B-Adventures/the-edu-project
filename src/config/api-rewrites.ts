// BFF 최소안(회장 2026-12-09 "A1. 최소안으로 진행"): 인증·세션·대시보드 묶음 라우트(app/api/v1/auth·dashboard·member)는
// 라우트 핸들러로 남기고, 나머지 /api/v1/* 는 함수 실행 없이 백엔드로 바로 넘긴다(Vercel 함수 호출 소진 방지).
// afterFiles 순서: 파일 시스템(정적 이름 라우트 핸들러)이 먼저 맞고, 동적 라우트보다 이 rewrite 가 먼저다.
//
// 대신 보기 시작(admin/auth/impersonate/{memberId})·종료(admin/auth/impersonate/exit)는 넘기지 않는다.
// 이 두 응답의 쿠키는 BFF(app/api/v1/[...path])가 다시 써야 한다(관리자 복귀 쿠키 생성, Domain·Path 조정).
// 정적 이름 라우트가 아니라 동적 라우트가 처리하므로 여기서 빼야 BFF 를 지난다.
const BFF_ONLY_PATTERN = 'admin/auth/impersonate/[^/]+/?$';

export const buildApiRewrites = (backendUrl: string | undefined) => {
  const backend = backendUrl?.trim().replace(/\/+$/, '');
  if (!backend) return [];
  return [
    {
      source: `/api/v1/:path((?!${BFF_ONLY_PATTERN}).*)`,
      destination: `${backend}/:path`,
    },
  ];
};
