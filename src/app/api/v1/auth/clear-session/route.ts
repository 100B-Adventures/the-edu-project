import { NextResponse } from 'next/server';

// 갱신 쿠키는 /api/v1/auth/refresh 아래에만 실려, 서버 세션까지 끝내려면 그 아래에서 처리한다.
export async function GET() {
  return new NextResponse(null, {
    status: 303,
    headers: { Location: '/api/v1/auth/refresh/clear-session' },
  });
}
