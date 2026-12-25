import type { NextConfig } from 'next';

import { withSentryConfig } from '@sentry/nextjs';
import { execFileSync } from 'node:child_process';

import packageJson from './package.json';
import { resolveAppEnvironment } from './src/config/app-environment';
import { CSP_REPORT_ONLY_HEADER } from './src/config/csp-report-only';

const resolveBuildCommit = () => {
  const vercelCommit = process.env.VERCEL_GIT_COMMIT_SHA?.trim();

  if (vercelCommit) return vercelCommit.slice(0, 7);

  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'local';
  }
};

const appVersion = packageJson.version;
const buildCommit = resolveBuildCommit();
const builtAt = new Date().toISOString();
const appEnvironment = resolveAppEnvironment({
  baseUrl: process.env.NEXT_PUBLIC_BASE_URL,
  projectProductionUrl: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  vercelEnv: process.env.VERCEL_ENV,
});
const appVersionIdentity = `${appVersion}+${buildCommit}`;

const nextConfig: NextConfig = {
  // 메타데이터(<title>·<meta>·아이콘)를 본문 뒤에 따로 흘려 보내지 않고 <head> 에 바로 넣는다(모든 브라우저).
  // Next 15.5 기본값은 메타데이터를 `<div hidden><!--$?--><template id="B:0">` 경계로 늦게 흘리고 스크립트가 head 로 옮긴다.
  // 서비스워커가 화면을 제어하면 문서 응답이 늦게·덩어리로 와서 그 경계가 하이드레이션 도중 바뀌어 React #418 이 난다
  // (비회원 전자책 결제 화면 걷기 약 20%, 서비스워커를 막으면 0/20, 이 설정을 켜면 0/24).
  htmlLimitedBots: /.*/,
  allowedDevOrigins: ['app.dev.the-edu.site', '*.dev.the-edu.site'],
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
    NEXT_PUBLIC_APP_COMMIT: buildCommit,
    NEXT_PUBLIC_APP_BUILT_AT: builtAt,
    NEXT_PUBLIC_APP_ENV: appEnvironment,
  },
  // BFF 최소안(회장 2026-12-09 "A1. 최소안으로 진행"): 인증·세션·대시보드 묶음 라우트(app/api/v1/auth·dashboard·member)는
  // 라우트 핸들러로 남기고, 나머지 /api/v1/* 는 함수 실행 없이 백엔드로 바로 넘긴다(Vercel 함수 호출 소진 방지).
  // afterFiles 순서: 파일 시스템(정적 이름 라우트 핸들러)이 먼저 맞고, 동적 라우트보다 이 rewrite 가 먼저다.
  async rewrites() {
    const backend = process.env.BACKEND_API_URL?.trim().replace(/\/+$/, '');
    if (!backend) return [];
    return [{ source: '/api/v1/:path*', destination: `${backend}/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'x-app-version',
            value: appVersionIdentity,
          },
          // D-4: 보안 헤더 4종(QA4 security-report). 프레임은 같은 출처만 허용한다.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          // D7-12: 차단 없이 보고만 한다(Report-Only). 출처 목록은 csp-report-only.ts.
          CSP_REPORT_ONLY_HEADER,
        ],
      },
    ];
  },
  images: {
    // 화면 서버 메모리(P-05): 변환 폭을 1920 까지만 연다. 기본값의 3840 은 12MP 사진 한 장 변환에 약 200MB,
    // 1920 은 약 64MB 를 더 쓴다(sharp 0.35 실측, 겹친 4건이면 약 600MB 대 250MB).
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    // 원본을 통째로 메모리에 받는 상한. 올릴 수 있는 사진보다 넉넉하게 두고 기본값 50MB 는 줄인다.
    maximumResponseBody: 25_000_000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'theedu.s3.ap-northeast-2.amazonaws.com',
      },
      {
        // R2 이관 이후 이미지 호스트. next/image 미허용으로 study-rooms
        // 목록에서 Invalid src prop 렌더 크래시가 발생해 에러 바운더리
        // 텍스트가 그대로 넘쳐 768/834px 가로 넘침(74px/41px)을 일으킨
        // 실측 결함(dev.d-edu.site 실데이터, 2026-09-25) 수정.
        protocol: 'https',
        hostname: '32cd2fa416bea795bf67cbf65411103b.r2.cloudflarestorage.com',
      },
    ],
  },
  turbopack: {
    rules: {
      '*.svg': {
        loaders: ['@svgr/webpack'],
        as: '*.js',
      },
    },
  },
  webpack: (config) => {
    config.module.rules.push({
      test: /\.svg$/,
      use: ['@svgr/webpack'],
    });
    return config;
  },
};
const shouldEnableSentry = process.env.NEXT_PUBLIC_ENABLE_SENTRY === 'true';

const sentryOptions = {
  silent: true,
  telemetry: false,
  widenClientFileUpload: true,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  org: 'dedu',
  project: 'dedu',
  sentryUrl: 'https://app.glitchtip.com',
};

export default shouldEnableSentry
  ? withSentryConfig(nextConfig, sentryOptions)
  : nextConfig;
