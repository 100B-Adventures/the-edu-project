import type { ReactNode } from 'react';

import { unitNoteKeys } from '@/entities/unit-note';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePageOps } from './use-page-ops';

const mocks = vi.hoisted(() => ({
  deletePage: vi.fn(),
  appendPages: vi.fn(),
  updatePage: vi.fn(),
  upload: vi.fn(),
  order: [] as string[],
}));

vi.mock('@/entities/unit-note', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/unit-note')>()),
  repository: {
    deletePage: mocks.deletePage,
    appendPages: mocks.appendPages,
    updatePage: mocks.updatePage,
  },
}));
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({ uploadDrawingAsync: mocks.upload }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));

const page = (pageId: number) => ({ pageId }) as never;
const library = (ids: number[]) =>
  ({ detail: { pages: ids.map(page), teachingLayers: [] } }) as never;

const setup = () => {
  const client = new QueryClient();
  client.setQueryData(unitNoteKeys.detail(7), library([1, 2, 3]));
  const goTo = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    () => usePageOps(7, [page(1), page(2), page(3)], 0, goTo),
    { wrapper }
  );
  return { client, goTo, ...hook };
};

describe('T-PAGEOPS 쪽 추가·옮기기 앞에서 대기 중 삭제를 먼저 보낸다(통합 검수 3번)', () => {
  beforeEach(() => {
    mocks.order.length = 0;
    mocks.deletePage.mockReset();
    mocks.appendPages.mockReset();
    mocks.updatePage.mockReset();
    mocks.upload.mockReset();
    mocks.upload.mockResolvedValue({ mediaId: 'm' });
    mocks.deletePage.mockImplementation(async () => {
      mocks.order.push('delete');
      return library([1, 3]);
    });
    mocks.appendPages.mockImplementation(async () => {
      mocks.order.push('append');
      return library([1, 3, 9]);
    });
    mocks.updatePage.mockImplementation(async () => {
      mocks.order.push('move');
      return library([1, 3]);
    });
  });

  it('T-PAGEOPS-1 2쪽을 지운 직후 맨 뒤에 추가하면 삭제가 먼저 가고, 자리 번호는 지운 뒤의 쪽 수(2)로 계산한다', async () => {
    const { result, goTo } = setup();
    await act(async () => {
      await result.current.remove(1);
    });
    expect(mocks.deletePage).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.addBlank('end');
    });
    expect(mocks.order).toEqual(['delete', 'append']);
    // 지운 뒤 2쪽 + 새 쪽 = 3번째 자리. 옛 쪽 수(3)로 계산하면 4번째(goTo(3))로 어긋난다.
    expect(goTo).toHaveBeenLastCalledWith(2);
    expect(mocks.updatePage).not.toHaveBeenCalled();
  });

  it('T-PAGEOPS-2 2쪽을 지운 직후 쪽을 옮기면 삭제가 먼저 간다', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.remove(1);
    });
    await act(async () => {
      await result.current.move(0, 1);
    });
    expect(mocks.order).toEqual(['delete', 'move']);
    // 지운 뒤 목록 [1, 3] 의 0번째(1)를 2번 자리로
    expect(mocks.updatePage).toHaveBeenCalledWith(
      7,
      1,
      { position: 2 },
      { ownNotice: true }
    );
  });

  it('T-PAGEOPS-3 거절: 삭제 전송이 실패하면 추가·옮기기를 하지 않고 화면을 되돌린다', async () => {
    mocks.deletePage.mockRejectedValue(new Error('x'));
    const { result, client } = setup();
    await act(async () => {
      await result.current.remove(1);
    });
    await act(async () => {
      await result.current.addBlank('end');
    });
    expect(mocks.appendPages).not.toHaveBeenCalled();
    const cached = client.getQueryData<{ detail: { pages: unknown[] } }>(
      unitNoteKeys.detail(7)
    );
    expect(cached?.detail.pages).toHaveLength(3);
  });

  it('T-PAGEOPS-MOVEFAIL 새 쪽의 자리 옮기기만 실패하면 맨 끝에 넣었다고 알린다', async () => {
    mocks.updatePage.mockRejectedValue(new Error('net'));
    mocks.appendPages.mockResolvedValue(library([1, 2, 3, 9]));
    const { result, goTo } = setup();
    await act(() => result.current.addBlank('after'));
    expect(showBottomToast).toHaveBeenCalledWith('맨 끝에 넣었어요', {
      aboveTools: true,
    });
    expect(goTo).toHaveBeenCalledWith(3);
  });

  it('T-PAGEOPS-4 새로고침·탭 닫기(pagehide)에는 7초를 기다리지 않고 keepalive 로 삭제를 보낸다', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.remove(1);
    });
    expect(mocks.deletePage).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(mocks.deletePage).toHaveBeenCalledWith(7, 2, { keepalive: true });
    // 한 번만 보낸다(이어서 언마운트해도 또 보내지 않는다).
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(mocks.deletePage).toHaveBeenCalledTimes(1);
  });

  it('T-PAGEOPS-5 거절: 앞 삭제 전송이 실패하면 이번 삭제는 하지 않는다', async () => {
    mocks.deletePage.mockRejectedValue(new Error('x'));
    const { result, client } = setup();
    await act(async () => {
      await result.current.remove(1);
    });
    await act(async () => {
      await result.current.remove(0);
    });
    // 앞 삭제 실패로 화면이 3쪽으로 돌아왔고, 이번 삭제는 대기에 들어가지 않는다.
    const cached = client.getQueryData<{ detail: { pages: unknown[] } }>(
      unitNoteKeys.detail(7)
    );
    expect(cached?.detail.pages).toHaveLength(3);
    mocks.deletePage.mockClear();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(mocks.deletePage).not.toHaveBeenCalled();
  });
});

describe('T-PAGEOPS-DQA25 지운 뒤 보던 쪽을 지킨다(시안 note-view.html delAt)', () => {
  it('보는 쪽(1쪽)이 아닌 2쪽을 지우면 1쪽에 그대로 있고, 되돌려도 1쪽이다', async () => {
    const { result, goTo } = setup();
    await act(async () => {
      await result.current.remove(1);
    });
    expect(goTo).toHaveBeenLastCalledWith(0);
  });
});
