import { NextResponse } from 'next/server';

// 갱신 쿠키는 /api/v1/auth/refresh 아래에만 실린다. 307 은 POST 를 그대로 다시 보낸다.
export async function POST() {
  return new NextResponse(null, {
    status: 307,
    headers: { Location: '/api/v1/auth/refresh/logout' },
  });
}
