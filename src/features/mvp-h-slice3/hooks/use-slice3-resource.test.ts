import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { useSlice3Resource } from './use-slice3-resource';

const deferred = () => {
  let resolve!: (value: string) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<string>((ok, no) => {
    resolve = ok;
    reject = no;
  });
  return { promise, resolve, reject };
};

const forbidden = { response: { status: 403 } };

const setup = () => {
  const first = deferred();
  const second = deferred();
  const loadFirst = () => first.promise;
  const loadSecond = () => second.promise;
  const view = renderHook(({ load }) => useSlice3Resource(load), {
    initialProps: { load: loadFirst },
  });
  const switchLoad = () => view.rerender({ load: loadSecond });
  return { first, second, view, switchLoad };
};

describe('useSlice3Resource 마지막 요청만 반영', () => {
  test('T-RES-STALE-1 옛 요청의 403 이 새 요청 성공 뒤에 와도 새 결과를 덮지 않는다', async () => {
    const { first, second, view, switchLoad } = setup();
    switchLoad();
    await act(async () => second.resolve('회원 본문'));
    await act(async () => first.reject(forbidden));
    expect(view.result.current).toMatchObject({
      data: '회원 본문',
      loading: false,
      error: false,
      forbidden: false,
    });
  });

  test('T-RES-STALE-2 옛 성공이 새 성공 뒤에 와도 새 결과를 둔다', async () => {
    const { first, second, view, switchLoad } = setup();
    switchLoad();
    await act(async () => second.resolve('새 자료'));
    await act(async () => first.resolve('옛 자료'));
    expect(view.result.current.data).toBe('새 자료');
  });

  test('T-RES-STALE-3 옛 요청이 먼저 끝나도 새 요청을 기다리는 동안은 불러오는 중이다', async () => {
    const { first, view, switchLoad } = setup();
    switchLoad();
    await act(async () => first.reject(forbidden));
    expect(view.result.current).toMatchObject({
      loading: true,
      error: false,
      forbidden: false,
    });
  });

  test('T-RES-STALE-4 load 가 바뀐 모든 렌더에서 옛 자료가 새 자료처럼 보이지 않는다', async () => {
    const seen: { loading: boolean; data: string | null }[] = [];
    const loadFirst = () => Promise.resolve('1장');
    const loadSecond = () => new Promise<string>(() => {});
    const view = renderHook(
      ({ load }) => {
        const resource = useSlice3Resource(load);
        seen.push({ loading: resource.loading, data: resource.data });
        return resource;
      },
      { initialProps: { load: loadFirst } }
    );
    await waitFor(() => expect(view.result.current.data).toBe('1장'));
    seen.length = 0;
    view.rerender({ load: loadSecond });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen).toEqual(seen.map(() => ({ loading: true, data: null })));
  });

  test('T-RES-STALE-5 같은 load 를 다시 부르면 마지막 요청만 반영하고, 부르는 동안 앞 자료는 둔다', async () => {
    const [initial, older, newer] = [deferred(), deferred(), deferred()];
    const load = vi
      .fn<() => Promise<string>>()
      .mockReturnValueOnce(initial.promise)
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    const view = renderHook(() => useSlice3Resource(load));
    await act(async () => initial.resolve('처음'));
    act(() => void view.result.current.reload());
    act(() => void view.result.current.reload());
    expect(view.result.current).toMatchObject({ data: '처음', loading: true });
    await act(async () => newer.resolve('마지막'));
    await act(async () => older.reject(forbidden));
    expect(view.result.current).toMatchObject({
      data: '마지막',
      loading: false,
      error: false,
    });
  });

  test('T-RES-STALE-6 화면이 사라진 뒤 도착한 결과는 버린다', async () => {
    const onData = vi.fn();
    const request = deferred();
    const load = () => request.promise;
    const view = renderHook(() => {
      const resource = useSlice3Resource(load);
      onData(resource.data, resource.error);
      return resource;
    });
    view.unmount();
    onData.mockClear();
    await act(async () => request.resolve('늦은 자료'));
    expect(onData).not.toHaveBeenCalled();
  });

  test('T-RES-STALE-7 load 가 바뀐 뒤에 부른 옛 reload 는 새 요청을 밀어내지 않는다', async () => {
    const { second, view, switchLoad } = setup();
    const oldReload = view.result.current.reload;
    switchLoad();
    await act(async () => second.resolve('새 자료'));
    await act(async () => void oldReload());
    expect(view.result.current).toMatchObject({
      data: '새 자료',
      loading: false,
    });
  });
});
