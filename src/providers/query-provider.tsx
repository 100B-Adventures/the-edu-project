'use client';

import type { ReactNode } from 'react';

import dynamic from 'next/dynamic';

import { useHydrated } from '@/shared/hooks/use-hydrated';
import {
  IsRestoringProvider,
  QueryCache,
  QueryClient,
  QueryClientProvider,
  isServer,
} from '@tanstack/react-query';

const ReactQueryDevtools =
  process.env.NODE_ENV === 'development' &&
  dynamic(
    () =>
      import('@tanstack/react-query-devtools').then(
        (mod) => mod.ReactQueryDevtools
      ),
    { ssr: false }
  );

interface QueryProviderProps {
  children: ReactNode;
}

/**
 * 4xx(권한 없음·없는 주소)는 다시 불러도 같은 답이라 다시 시도하지 않는다.
 * 그 밖의 실패는 한 번만 더 시도한다. 기본값(3번, 최대 7초)이면 장애 문구가 7초 뒤에야 뜨고 그동안 로딩만 보인다(QA 9회차 D7-10).
 */
export const shouldRetryQuery = (failureCount: number, error: unknown) => {
  const status = (error as { response?: { status?: number } } | null)?.response
    ?.status;
  if (status !== undefined && status >= 400 && status < 500) return false;
  return failureCount < 1;
};

/**
 * 서버 렌더의 조회 캐시는 요청과 함께 버려져야 한다. 조회에 gcTime 이 있으면 TanStack 이 서버에서도 그 시간짜리 타이머를 걸고,
 * 타이머가 요청 전체(캐시·응답·렌더 문맥)를 붙잡는다. 헤더의 프로필 사진이 3시간이다.
 * 로컬 production 빌드 측정(2026-12-28): /login 약 4천 회에 GC 뒤 힙이 243MB 에서 598MB 로 늘었고(회당 약 100KB),
 * 힙 400MB 에서는 화면만 반복해 열어도 힙 부족으로 죽었다. 서버에서는 훅이 무엇을 주든 타이머를 걸지 않는다.
 */
const makeServerQueryCache = () => {
  const cache = new QueryCache();
  const build = cache.build.bind(cache);
  cache.build = ((client, options, state) =>
    build(
      client,
      { ...options, gcTime: Infinity },
      state
    )) as QueryCache['build'];
  return cache;
};

export const makeQueryClient = (runningOnServer = isServer) =>
  new QueryClient({
    ...(runningOnServer ? { queryCache: makeServerQueryCache() } : {}),
    defaultOptions: { queries: { retry: shouldRetryQuery } },
  });

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = (runningOnServer = isServer) => {
  if (runningOnServer) return makeQueryClient(true);
  if (!browserQueryClient) browserQueryClient = makeQueryClient(false);
  return browserQueryClient;
};

export const QueryProvider = ({ children }: QueryProviderProps) => {
  const queryClient = getQueryClient();
  // 하이드레이션이 끝나기 전에는 어떤 조회도 시작·구독하지 않는다(TanStack 의 '복원 중' 상태).
  // 서버 HTML 은 조회 캐시가 빈 채로 그려진다. 하이드레이션은 시간을 쪼개 진행되는데, 그 사이에 먼저 붙은 조각이 조회를 시작해
  // 응답이 캐시를 채우면 아직 붙지 않은 조각이 첫 렌더에서 서버와 다른 값을 읽어 React #418 이 난다.
  // 서비스워커가 이 화면을 제어하면 스크립트 요청마다 서비스워커를 거쳐 하이드레이션이 더 길어져 자주 난다(수업·풀이 걷기 20~40%).
  // 조각마다 첫 렌더를 맞추는 대신 여기서 한 번에 막아, 첫 렌더가 모든 곳에서 서버와 같게 한다.
  const hydrated = useHydrated();

  return (
    <QueryClientProvider client={queryClient}>
      <IsRestoringProvider value={!hydrated}>
        {children}
        {ReactQueryDevtools ? (
          <ReactQueryDevtools initialIsOpen={false} />
        ) : null}
      </IsRestoringProvider>
    </QueryClientProvider>
  );
};
