import { server } from '@/mocks/node';
import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';

// findBy·waitFor 기본 1초는 CI 서버에서 CI 3개가 겹치면 화면이 뜨기 전에 끝난다(#944 T-LT-A034).
configure({ asyncUtilTimeout: 5000 });

beforeEach(() => {
  const mockResizeObserver = vi.fn();

  mockResizeObserver.mockReturnValue({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  });

  Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    configurable: true,
    value: mockResizeObserver,
  });
});

beforeAll(() => {
  server.listen();

  vi.mock('next/navigation', async () => {
    const actual = await vi.importActual('next-router-mock');

    return {
      ...actual,
      usePathname: vi.fn(() => '/dashboard/student'),
      useSearchParams: vi.fn(() => ({
        get: vi.fn(() => null),
      })),
    };
  });
});

afterEach(() => server.resetHandlers());

afterAll(() => server.close());
