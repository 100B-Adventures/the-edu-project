'use client';

import type { ReactNode } from 'react';

import dynamic from 'next/dynamic';

import { isServer, QueryClient, QueryClientProvider } from '@tanstack/react-query';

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

export const makeQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: shouldRetryQuery } } });

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = (runningOnServer = isServer) => {
  if (runningOnServer) return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
};

export const QueryProvider = ({ children }: QueryProviderProps) => {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {ReactQueryDevtools ? <ReactQueryDevtools initialIsOpen={false} /> : null}
    </QueryClientProvider>
  );
};
