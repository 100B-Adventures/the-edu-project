import { NextRequest, NextResponse } from 'next/server';

import {
  isForeignOrigin,
  isMutatingRequest,
} from '@/shared/lib/bff/origin-guard';
import {
  REFRESH_WAIT_COOKIE,
  SESSION_COOKIE_MISSING,
  SESSION_HINT_COOKIE,
  sessionHintCookie,
} from '@/shared/lib/bff/session';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { decodeJwt } from 'jose';

// CORS
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'https://localhost:3000',
  'https://dev.hongong.today',
  'https://hongong.today',
  'https://www.hongong.today',
  'https://dev.d-edu.site',
  'https://d-edu.site',
  'https://the-edu-front.vercel.app',
];
const createCorsHeaders = (origin: string) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, X-Custom-Header',
  'Access-Control-Allow-Credentials': 'true',
});

// 인증없이 접근 가능한 경로
const PUBLIC_PATHS = new Set<string>([
  '/',
  '/login',
  '/register',
  '/403',
  '/api/v1/auth/login',
  // 갱신·로그아웃은 로그인 쿠키가 만료된 뒤에 부른다. 권한 판정은 백엔드가 갱신 토큰으로 한다.
  '/api/v1/auth/refresh',
  '/api/v1/auth/refresh/logout',
  '/api/v1/auth/refresh/clear-session',
  '/api/v1/auth/logout',
  '/api/v1/auth/clear-session',
  '/api/v1/auth/sign-up', // 이메일 회원가입: 비로그인 방문자가 부른다
  '/api/v1/member/info', // 자체 인증 처리 (쿠키 없으면 204 반환)
  '/api/drawing-session-ingest', // dev: iPad 필기 캡처 (route는 production에서 404)
]);

const SESSION_CLEAR_PATHS = new Set<string>([
  '/api/v1/auth/clear-session',
  '/api/v1/auth/refresh/clear-session',
]);

const MVP_H_SHELL_ONLY_PATHS = [
  /^\/community$/,
  /^\/community\/notes\/[^/]+$/,
  /^\/checkout$/,
  /^\/dashboard\/student\/program(?:\/|$)/,
  /^\/dashboard\/teacher\/best$/,
  /^\/dashboard\/teacher\/(?:profile|requests)$/,
  /^\/declarations\/new$/,
  /^\/level$/,
  /^\/library(?:\/|$)/,
  /^\/notifications$/,
  /^\/pay-done$/,
] as const;

// 셸이 켜졌을 때 비회원도 여는 공개 화면. 화면이 비회원용 분기(전자책 미리보기,
// 게스트 토큰 레벨테스트, 공개 피드)를 이미 갖고 있고 백엔드는 /api/v1/public/** 로 잠금을 지킨다.
// 결제 화면(/checkout)은 시안 v3.25.2 checkout.html 이 비회원도 열도록 해(roles anon) 보기만 연다. 주문 생성·결제는
// 서버가 로그인을 요구하고, 비회원이 누르면 화면이 로그인으로 보낸다. 작성·대시보드(/community/notes/new, /dashboard/**)는 넣지 않는다.
// 공개 노트 상세는 숫자 ID 만 연다(S2 FR57). new·edit·숫자 아닌 주소는 로그인 가드로 간다.
const MVP_H_SHELL_GUEST_PATHS = [
  /^\/checkout$/,
  /^\/community$/,
  /^\/community\/notes\/\d+$/,
  /^\/declarations\/new$/,
  /^\/level$/,
  /^\/library(?:\/|$)/,
] as const;

function isMvpHShellGuestPath(pathname: string) {
  return MVP_H_SHELL_GUEST_PATHS.some((pattern) => pattern.test(pathname));
}

function isMvpHShellOnlyPath(pathname: string) {
  return MVP_H_SHELL_ONLY_PATHS.some((pattern) => pattern.test(pathname));
}

// next.js 인프라 내부로의 요청인지 판단
function isInfraRequest(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  return (
    // req.method === 'OPTIONS' ||
    req.headers.get('next-router-prefetch') === '1' ||
    req.headers.get('next-router-state-tree') === '1' ||
    req.headers.get('purpose') === 'prefetch' ||
    req.headers.get('rsc') === '1' ||
    searchParams.has('_rsc') ||
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    /\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|woff|woff2)$/.test(pathname)
  );
}

// 비회원이 학생 화면 주소를 문서로 열면 로그인 화면으로 보내지 않고 막힘 화면("로그인하면 이어서 볼 수 있어요")을
// 같은 주소에서 보여 준다(PRD AC-90f, 시안 _shell.js:95). 로그인 뒤에는 그 주소로 돌아온다.
const STUDENT_GATE_PATHS = [
  /^\/dashboard\/student(?:\/|$)/,
  /^\/mypage$/,
  /^\/notifications$/,
] as const;

export function isStudentGatePath(pathname: string) {
  return STUDENT_GATE_PATHS.some((pattern) => pattern.test(pathname));
}

function studentGateResponse(req: NextRequest) {
  if (!isMvpHShellEnabled() || req.method !== 'GET') return null;
  if (!(req.headers.get('accept') ?? '').includes('text/html')) return null;
  if (!isStudentGatePath(req.nextUrl.pathname)) return null;
  const url = req.nextUrl.clone();
  url.pathname = '/login-required';
  // 시안 screens/*.html 의 화면별 안내(gateAnon). 없는 화면은 기본 문구.
  const hint = [
    [/^\/dashboard\/student\/room(?:\/|$)/, 'lesson'],
    [/^\/dashboard\/student\/program\/?$/, 'p58'],
    [/^\/dashboard\/student\/?$/, 'today'],
  ].find(([path]) => (path as RegExp).test(req.nextUrl.pathname))?.[1];
  url.search = hint ? `?hint=${hint}` : '';
  return NextResponse.rewrite(url);
}

// 인증 없으면 로그인으로
function handleAuthGuard(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const accessToken = req.cookies.get('Authorization')?.value;
  // const refreshToken = req.cookies.get('refresh')?.value;

  if (!accessToken) {
    // API 요청을 로그인 화면으로 돌리면 200 HTML 이 된다. 401 로 알려야 화면이 갱신하고 다시 보낸다.
    if (
      pathname.startsWith('/api/') &&
      !(req.headers.get('accept') ?? '').includes('text/html')
    ) {
      return NextResponse.json(
        { code: SESSION_COOKIE_MISSING, message: '로그인이 필요합니다.' },
        { status: 401 }
      );
    }
    const gate = studentGateResponse(req);
    if (gate) return gate;
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  if (pathname.startsWith('/admin')) {
    try {
      // 토큰에는 본래 역할만 있다. ADMIN_MEMBER_IDS 로 관리자 권한을 더 받는 선생님은 여기서 통과시키고,
      // 최종 판정은 admin/layout.tsx 가 /members/info 의 isAdmin 으로 한다(아니면 /403).
      // 학생·보호자·미완성 회원은 예전처럼 여기서 바로 /403 이다.
      const role = decodeJwt(accessToken).auth;
      if (role !== 'ROLE_ADMIN' && role !== 'ROLE_TEACHER') {
        const url = req.nextUrl.clone();
        url.pathname = '/403';
        url.search = '';
        return NextResponse.redirect(url);
      }
    } catch {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('from', pathname);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

function isPublicCourseLessonsRequest(req: NextRequest) {
  return (
    req.method === 'GET' &&
    /^\/api\/v1\/common\/courses\/[^/]+\/lessons$/.test(req.nextUrl.pathname)
  );
}

function isPublicMvpHCommentsRequest(req: NextRequest) {
  return (
    req.method === 'GET' &&
    /^\/api\/v1\/mvp-h\/public\/notes\/\d+\/comments$/.test(
      req.nextUrl.pathname
    )
  );
}

// D-149 공개 상담 글의 좋아요 수·댓글 목록만 비회원에게 연다(읽기 전용). 쓰기·신고는 인증 가드를 유지한다.
function isPublicConsultationReadRequest(req: NextRequest) {
  return (
    req.method === 'GET' &&
    /^\/api\/v1\/consultation\/cases\/\d+\/(reactions|comments)$/.test(
      req.nextUrl.pathname
    )
  );
}

function isPublicMvpHNotePageRequest(req: NextRequest) {
  return (
    req.method === 'GET' &&
    /^\/community\/notes\/\d+$/.test(req.nextUrl.pathname)
  );
}

const FIRST_VISIT_COOKIE = 'odk_first';
const FIRST_VISIT_MAX_AGE = 60 * 60 * 24 * 90;

/** 첫 진입 경로 종류(AC-58j): 공개 노트·공개 피드·랜딩·판매 화면·기타. 노트 식별자 외 개인정보는 넣지 않는다. */
export const firstVisitEntry = (
  pathname: string
): { kind: string; noteId?: string } => {
  const note = /^\/community\/notes\/(\d+)/.exec(pathname);
  if (note) return { kind: 'PUBLIC_NOTE', noteId: note[1] };
  if (pathname === '/community' || pathname.startsWith('/community/'))
    return { kind: 'PUBLIC_FEED' };
  if (pathname === '/') return { kind: 'LANDING' };
  if (
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/library') ||
    pathname.startsWith('/level')
  )
    return { kind: 'SALES' };
  return { kind: 'OTHER' };
};

/** 비회원이 처음 문서를 열 때만, 서버가 첫 진입 경로와 시각을 1차 쿠키로 남긴다(AC-58j). 이미 있으면 덮지 않는다. */
const withFirstVisitCookie = (req: NextRequest, res: NextResponse) => {
  if (req.method !== 'GET') return res;
  if (!(req.headers.get('accept') ?? '').includes('text/html')) return res;
  if (req.nextUrl.pathname.startsWith('/api/')) return res;
  if (req.cookies.get(FIRST_VISIT_COOKIE)) return res;
  if (req.cookies.get('Authorization')) return res;
  const entry = firstVisitEntry(req.nextUrl.pathname);
  res.cookies.set(
    FIRST_VISIT_COOKIE,
    encodeURIComponent(
      JSON.stringify({ ...entry, at: new Date().toISOString() })
    ),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.nextUrl.protocol === 'https:',
      path: '/',
      maxAge: FIRST_VISIT_MAX_AGE,
    }
  );
  return res;
};

const isDocumentRequest = (req: NextRequest) =>
  req.method === 'GET' &&
  (req.headers.get('accept') ?? '').includes('text/html') &&
  !req.nextUrl.pathname.startsWith('/api/');

/**
 * 로그인 쿠키만 만료된 채 화면을 열면 갱신 경로를 한 번 거친다(갱신 쿠키는 그 경로에만 실린다).
 * 앱 안 이동(RSC 요청)도 거쳐야 한다. Next 가 그 표시 헤더를 미들웨어에 넘기지 않아 Accept 로는 가를 수 없다.
 */
function sessionRefreshRedirect(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (req.method !== 'GET' || pathname.startsWith('/api/')) return null;
  if (pathname === '/login' || pathname === '/register') return null;
  if (req.cookies.get('Authorization')?.value) return null;
  if (!req.cookies.get(SESSION_HINT_COOKIE)?.value) return null;
  if (req.cookies.get(REFRESH_WAIT_COOKIE)) return null;
  const url = req.nextUrl.clone();
  url.pathname = '/api/v1/auth/refresh';
  url.search = '';
  url.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(url);
}

/** 로그인한 요청에 표시 쿠키를 남긴다. 로그인·로그아웃 라우트의 응답은 그 라우트가 정한다. */
const withSessionHint = (req: NextRequest, res: NextResponse) => {
  if (!req.cookies.get('Authorization')?.value) return res;
  if (req.nextUrl.pathname.startsWith('/api/v1/auth/')) return res;
  if (req.cookies.get(SESSION_HINT_COOKIE) && !isDocumentRequest(req))
    return res;
  res.headers.append('Set-Cookie', sessionHintCookie('set'));
  return res;
};

// 미들웨어 메인함수
export function middleware(req: NextRequest) {
  return withSessionHint(req, withFirstVisitCookie(req, handleRequest(req)));
}

function handleRequest(req: NextRequest) {
  const { pathname, origin } = req.nextUrl;

  if (req.method === 'OPTIONS') {
    const reqOrigin = req.headers.get('origin') || origin;
    let allowedOrigin = reqOrigin;

    if (!ALLOWED_ORIGINS.includes(reqOrigin)) {
      allowedOrigin = ALLOWED_ORIGINS[0] || '*';
    }

    const corsHeaders = createCorsHeaders(allowedOrigin);

    return new NextResponse(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  // BFF 프록시가 rewrites 로 바뀌어 라우트 핸들러의 출처 검사가 사라졌다. /api/v1 쓰기 요청 전체의 출처 검사를 여기서 한다
  // (교차 리뷰 P1-2 는 포인트 경로만, 보안 QA S-03 이 쓰기 전체로 넓혔다. 백엔드도 같은 검사를 한다).
  if (
    pathname.startsWith('/api/v1/') &&
    isMutatingRequest(req.method) &&
    isForeignOrigin(req.headers, req.nextUrl.host)
  ) {
    return NextResponse.json(
      { code: 'FORBIDDEN_ORIGIN', message: '허용되지 않은 출처의 요청입니다.' },
      { status: 403 }
    );
  }

  // 세션 정리는 GET 이지만 상태를 바꾸므로 쓰기 요청과 같은 출처 검사를 한다. GET 이동에는 Origin 이 없고
  // Referer 도 뺄 수 있어, 브라우저가 붙이는 Sec-Fetch-Site 도 본다.
  if (
    SESSION_CLEAR_PATHS.has(pathname) &&
    (isForeignOrigin(req.headers, req.nextUrl.host) ||
      req.headers.get('sec-fetch-site') === 'cross-site')
  ) {
    return NextResponse.json(
      { code: 'FORBIDDEN_ORIGIN', message: '허용되지 않은 출처의 요청입니다.' },
      { status: 403 }
    );
  }

  if (isInfraRequest(req)) {
    return NextResponse.next();
  }

  // 셸이 꺼진 운영에서는 인증 리다이렉트나 React 스트리밍보다 먼저 신규 주소를 닫는다.
  // 페이지의 notFound()만으로는 스트리밍 헤더가 먼저 확정돼 HTTP 200이 될 수 있다.
  if (!isMvpHShellEnabled() && isMvpHShellOnlyPath(pathname)) {
    return new NextResponse(null, { status: 404 });
  }

  const refreshRedirect = sessionRefreshRedirect(req);
  if (refreshRedirect) return refreshRedirect;

  // 셸 켜짐: 비회원 공개 화면 통과
  if (
    isMvpHShellEnabled() &&
    req.method === 'GET' &&
    isMvpHShellGuestPath(pathname)
  ) {
    return NextResponse.next();
  }

  // 공개 경로 통과
  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  // 백엔드 공개 API 경로는 인증 없이 통과 (BFF에서 쿠키는 자동으로 붙음)
  if (pathname.startsWith('/api/v1/public/')) {
    return NextResponse.next();
  }

  // 공개 노트 댓글 목록만 비회원에게 연다. 등록·삭제와 다른 MVP-H API는 인증 가드를 유지한다.
  if (isPublicMvpHCommentsRequest(req)) {
    return NextResponse.next();
  }

  if (isPublicConsultationReadRequest(req)) {
    return NextResponse.next();
  }

  // 공개 노트 상세 페이지만 비회원에게 연다. 새 글과 하위 편집 경로는 인증 가드를 유지한다.
  if (isPublicMvpHNotePageRequest(req)) {
    return NextResponse.next();
  }

  // 구매 전 커리큘럼 메타데이터 공개. 백엔드가 잠긴 본문·문제는 제거한다.
  if (isPublicCourseLessonsRequest(req)) {
    return NextResponse.next();
  }

  // 인증 가드
  return handleAuthGuard(req);
}

export const config = {
  matcher: [
    '/',
    '/api/:path*',
    '/dashboard/:path*',
    '/community',
    '/community/notes/:path*',
    '/checkout',
    '/declarations/new',
    '/level',
    '/library/:path*',
    '/pay-done',
    '/study-rooms/:path*',
    '/mypage',
    '/notifications',
    '/admin/:path*',
    '/403',
  ],
};
