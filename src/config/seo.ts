// 검색 노출용 Next 설정 조각(GEO-01 www 넘김, GEO-05 옛 강사 주소, GEO-10 운영 밖 noindex).
import type { NextConfig } from 'next';

import type { AppEnvironment } from './app-environment';

type Redirects = Awaited<ReturnType<NonNullable<NextConfig['redirects']>>>;
type Headers = Awaited<ReturnType<NonNullable<NextConfig['headers']>>>;

const APEX = 'https://hongong.today';
const WWW_HOST = 'www.hongong.today';
/** 운영 공개 호스트. 이 호스트의 응답에는 환경값이 무엇이든 noindex 를 붙이지 않는다. */
export const PRODUCTION_HOST_PATTERN = '(www\\.)?hongong\\.today';

// API·빌드 자원·서비스워커·앱 링크 확인 파일은 www 에 열려 있던 화면이 계속 써야 해서 넘기지 않는다.
const WWW_SOURCE = '/:path((?!api/|_next/|\\.well-known/|sw\\.js).*)';

export const buildSeoRedirects = (): Redirects => [
  // 프록시가 Host 를 바꿔도 걸리도록 X-Forwarded-Host 도 본다.
  {
    source: WWW_SOURCE,
    has: [{ type: 'host', value: WWW_HOST }],
    destination: `${APEX}/:path`,
    statusCode: 301,
  },
  {
    source: WWW_SOURCE,
    has: [{ type: 'header', key: 'x-forwarded-host', value: WWW_HOST }],
    destination: `${APEX}/:path`,
    statusCode: 301,
  },
  // 실명이 들어간 옛 강사 주소(회장 12-23).
  {
    source: '/teachers/jo-sungjin',
    destination: '/teachers/rene-t',
    statusCode: 301,
  },
  // 광고 착지 주소(2027-01-02). 착지가 바뀔 수 있어 임시 이동이고, 쿼리(utm)는 Next 가 그대로 넘긴다.
  { source: '/winter', destination: '/program', statusCode: 307 },
  { source: '/g2', destination: '/program', statusCode: 307 },
];

export const buildNoindexHeaders = (appEnvironment: AppEnvironment): Headers =>
  appEnvironment === 'production'
    ? []
    : [
        {
          source: '/:path*',
          missing: [{ type: 'host', value: PRODUCTION_HOST_PATTERN }],
          headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
        },
      ];
