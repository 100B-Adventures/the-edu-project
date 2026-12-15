import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import {
  type SessionContextValue,
  SessionProviderContext,
  useSession,
} from './session-context';

const Probe = () => {
  const { status, member } = useSession();
  return <span>{`${status}:${member ? 'member' : 'none'}`}</span>;
};

const value = (patch: Partial<SessionContextValue>): SessionContextValue => ({
  status: 'authenticated',
  member: { id: 1 } as unknown as SessionContextValue['member'],
  error: null,
  refresh: async () => null,
  ...patch,
});

describe('useSession 하이드레이션 첫 렌더 (#418)', () => {
  it('[SES-1] 서버 렌더에서는 세션 조회가 끝난 값이 있어도 서버 HTML 을 그릴 때의 상태를 돌려준다', () => {
    const html = renderToString(
      <SessionProviderContext.Provider value={value({ ssrStatus: 'loading' })}>
        <Probe />
      </SessionProviderContext.Provider>
    );
    expect(html).toContain('loading:none');
  });

  it('[SES-2] 서버 상태 값이 없는 쪽(옛 호출)은 받은 값을 그대로 돌려준다', () => {
    const html = renderToString(
      <SessionProviderContext.Provider value={value({})}>
        <Probe />
      </SessionProviderContext.Provider>
    );
    expect(html).toContain('authenticated:member');
  });

  it('[SES-3] 서버 HTML 을 실제로 하이드레이트해도 복구 가능한 오류(#418)가 없고, 붙은 뒤 인증 상태로 바뀐다', async () => {
    const tree = (
      <SessionProviderContext.Provider
        value={value({ status: 'authenticated', ssrStatus: 'loading' })}
      >
        <Probe />
      </SessionProviderContext.Provider>
    );
    // 서버는 조회가 끝나기 전 상태(loading)로 그린 HTML 을 보낸다.
    const serverHtml = renderToString(
      <SessionProviderContext.Provider
        value={value({
          status: 'loading',
          member: null,
          ssrStatus: 'loading',
        })}
      >
        <Probe />
      </SessionProviderContext.Provider>
    );
    expect(serverHtml).toContain('loading:none');
    const container = document.createElement('div');
    container.innerHTML = serverHtml;
    document.body.appendChild(container);
    const onRecoverableError = vi.fn();
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      // 브라우저에서는 세션 조회가 하이드레이션 도중 끝나 있다(value 는 이미 authenticated).
      await act(async () => {
        root = hydrateRoot(container, tree, { onRecoverableError });
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(
        consoleError.mock.calls.filter((call) =>
          String(call[0]).includes('Hydration')
        )
      ).toHaveLength(0);
      expect(container.textContent).toBe('authenticated:member');
    } finally {
      await act(async () => root?.unmount());
      consoleError.mockRestore();
      container.remove();
    }
  });
});
