import { NoteTitle } from '@/features/unit-note/components/odokgong/note-title';
import { http } from '@/shared/api/http/http.transport';
import { installHttpInterceptors } from '@/shared/api/http/interceptors';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const common = vi.hoisted(() => vi.fn());

vi.mock('@/shared/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib')>()),
  ShowErrorToast: common,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const FALLBACK = '제목을 저장하지 못했어요';

const failing =
  (status?: number, message?: string) =>
  (config: InternalAxiosRequestConfig) => {
    const response = status
      ? { status, statusText: '', headers: {}, config, data: { message } }
      : undefined;
    return Promise.reject(
      new AxiosError('x', 'ERR', config, {}, response as never)
    );
  };

const original = http.private.defaults.adapter;
beforeAll(() => {
  installHttpInterceptors();
});
afterAll(() => {
  http.private.defaults.adapter = original;
});

describe('노트 보기 제목 저장 실패 안내는 제목 옆 한 줄', () => {
  it.each([
    ['500', failing(500, 'x'), FALLBACK],
    ['연결 끊김', failing(), FALLBACK],
    [
      '400 이유 있음',
      failing(400, '제목은 80자까지예요.'),
      '제목은 80자까지예요.',
    ],
    ['400 이유 없음', failing(400), FALLBACK],
  ])('%s', async (_, adapter, text) => {
    common.mockClear();
    http.private.defaults.adapter = adapter;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteTitle
          nodeId={16}
          saved="처음 제목"
          fallback="수와 식 개념노트"
        />
      </QueryClientProvider>
    );
    const box = screen.getByRole('textbox', { name: '노트 제목' });
    fireEvent.change(box, { target: { value: '바꾼 제목' } });
    fireEvent.blur(box);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(common).not.toHaveBeenCalled();
  });
});
