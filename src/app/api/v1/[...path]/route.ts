import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { serverEnv } from '@/shared/constants/api';
import {
  applySetCookies,
  extractErrorCode,
  extractErrorMessage,
  safeJson,
} from '@/shared/lib';
import { fetchBackend } from '@/shared/lib/bff/fetch-backend';
import {
  isChargingRequest,
  isForeignOrigin,
} from '@/shared/lib/bff/origin-guard';
import { applyAdminReturnCookieForBff } from '@/shared/lib/bff/utils.admin-cookies';

if (!serverEnv.backendApiUrl) throw new Error('BASE_URL is not defined');

/**
 * (2026-12-09) 이 catch-all 은 더 이상 요청을 받지 않는다. next.config.ts rewrites 가 /api/v1/:path* 를
 * 백엔드로 직접 넘기고(afterFiles 는 동적 라우트보다 먼저 맞는다), auth·dashboard·member 정적 라우트만 핸들러로 남는다.
 * 파일은 기존 계약 테스트가 import 해서 남겼다. BFF 완전 제거 때 테스트와 함께 지운다(구현현황 백로그 참조).
 *
 * BFF Catch-all Route Handler
 *
 * 모든 /api/v1/* 요청을 백엔드로 프록시합니다.
 * - 로컬 환경: localhost 쿠키로 변환하여 저장
 * - 프로덕션: 백엔드 쿠키 그대로 전달
 *
 * 특정 라우트(/api/v1/auth/login 등)가 있으면 해당 라우트가 우선 처리됩니다.
 */
/**
 * ROLE_* 값을 API 경로 prefix로 변환
 * - ROLE_TEACHER → teacher
 * - ROLE_STUDENT → student
 */
function normalizeRoleInPath(segments: string[]): string[] {
  return segments.map((segment) => {
    if (segment === 'ROLE_TEACHER') return 'teacher';
    if (segment === 'ROLE_STUDENT') return 'student';
    return segment;
  });
}

async function handleRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { method, headers } = request; // body는 사용하지 않음
  const { searchParams } = request.nextUrl;
  const params = await context.params;
  const pathSegments = params.path;
  // 포인트가 나가는 요청은 다른 사이트에서 온 것이면 백엔드에 닿기 전에 막는다(교차 리뷰 P1-2).
  if (
    isChargingRequest(method, pathSegments) &&
    isForeignOrigin(headers, request.nextUrl.host)
  ) {
    return NextResponse.json(
      { code: 'FORBIDDEN_ORIGIN', message: '허용되지 않은 출처의 요청입니다.' },
      { status: 403 }
    );
  }
  // ROLE_* 값을 API 경로 prefix로 변환
  const normalizedSegments = normalizeRoleInPath(pathSegments);
  const backendPath = `/${normalizedSegments.join('/')}`;

  // 쿼리 파라미터 추가
  const queryString = searchParams.toString();
  const backendUrl = `${serverEnv.backendApiUrl}${backendPath}${queryString ? `?${queryString}` : ''}`;

  // 쿠키 수집 및 전달
  const cookieJar = await cookies();
  const allow = new Set([
    'Authorization',
    'refresh',
    'refresh-token',
    'admin-return',
    'sid',
    'guest_token',
    'guest_proof',
  ]);
  const cookieHeader = cookieJar
    .getAll()
    .filter((cookie) => allow.has(cookie.name))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ');

  // 요청 헤더 준비
  const requestHeaders: HeadersInit = {};

  // Content-Type은 본문이 있을 때만 설정
  const contentType = headers.get('Content-Type');
  if (contentType) {
    requestHeaders['Content-Type'] = contentType;
  } else if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (cookieHeader) {
    requestHeaders['Cookie'] = cookieHeader;
  }

  // 멱등 키는 있을 때만 그대로 전달한다(api-contract §0). 없으면 기존 요청과 같다.
  const idempotencyKey = headers.get('Idempotency-Key');
  if (idempotencyKey) {
    requestHeaders['Idempotency-Key'] = idempotencyKey;
  }

  // 비회원 레벨 테스트 소유권은 숫자 testId와 이 헤더의 쌍으로 검증한다.
  // BFF에서 누락하면 브라우저가 보낸 토큰이 백엔드에 닿지 않아 모든 재개·답안·업로드가 404가 된다.
  const levelGuestToken = headers.get('X-Guest-Token');
  if (levelGuestToken) {
    requestHeaders['X-Guest-Token'] = levelGuestToken;
  }

  // 요청 본문 처리
  let requestBody: string | undefined;
  if (
    method === 'POST' ||
    method === 'PUT' ||
    method === 'PATCH' ||
    method === 'DELETE'
  ) {
    try {
      requestBody = await request.text();
    } catch {
      // 본문이 없거나 읽을 수 없는 경우
      requestBody = undefined;
    }
  }

  // 백엔드로 요청 전송
  const sent = await fetchBackend(backendUrl, {
    method,
    headers: requestHeaders,
    body: requestBody,
    cache: 'no-store',
  });
  if ('failure' in sent) {
    const { status, code, message, reason } = sent.failure;
    // 경로와 질의에는 토큰이 실릴 수 있어 남기지 않는다(dashboard 의 안전 이벤트와 같은 방식).
    process.stderr.write(
      `${JSON.stringify({ eventId: 'BFF_BACKEND_UNREACHABLE', method, errorClass: reason })}\n`
    );
    return NextResponse.json({ code, message }, { status });
  }
  const backendResponse = sent.response;

  // 응답 본문 파싱
  const payload = await safeJson(backendResponse);

  // 에러 응답 처리
  if (!backendResponse.ok) {
    const message = extractErrorMessage(payload) ?? '요청 처리에 실패했습니다.';
    const code = extractErrorCode(payload);
    // 백엔드가 실패 응답에 data 를 실어 보내면(예: 409 의 기존 풀이노트 id, 400 의 동의 종류) 그대로 보존한다.
    const errorData =
      payload && typeof payload === 'object' && 'data' in payload
        ? (payload as { data?: unknown }).data
        : undefined;
    const errorResponse = NextResponse.json(
      errorData === undefined || errorData === null
        ? { code, message }
        : { code, message, data: errorData },
      { status: backendResponse.status }
    );
    // 에러 응답에도 쿠키 적용 (리프레시 토큰 등)
    applySetCookies(backendResponse, errorResponse);
    applyAdminReturnCookieForBff(backendResponse, errorResponse);
    return errorResponse;
  }

  // 성공 응답 처리
  let response: NextResponse;
  if (backendResponse.status === 204) {
    response = new NextResponse(null, { status: 204 });
  } else {
    response = NextResponse.json(payload ?? null, {
      status: backendResponse.status,
      headers: {
        'Content-Type':
          backendResponse.headers.get('Content-Type') ?? 'application/json',
      },
    });
  }

  // 쿠키 적용 (로컬 환경에서는 Domain 제거)
  applySetCookies(backendResponse, response);
  applyAdminReturnCookieForBff(backendResponse, response);

  return response;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(request, context);
}
