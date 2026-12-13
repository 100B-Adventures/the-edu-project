/** @vitest-environment jsdom */
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import {
  type SessionContextValue,
  SessionProviderContext,
  useSession,
} from './session-context';

const Probe = () => <p>{useSession().status}</p>;

const value = (patch: Partial<SessionContextValue>): SessionContextValue => ({
  status: 'loading',
  ssrStatus: 'loading',
  member: null,
  error: null,
  refresh: async () => null,
  ...patch,
});

describe('useSession 하이드레이션', () => {
  it('T-HYD-1 서버 HTML 이 로딩 상태일 때 늦게 하이드레이션되는 조각이 이미 로그인 상태를 읽어도 첫 렌더는 서버와 같다(#418 방지)', async () => {
    const html = renderToString(
      <SessionProviderContext.Provider value={value({})}>
        <Probe />
      </SessionProviderContext.Provider>
    );
    expect(html).toContain('loading');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    const onRecoverableError = vi.fn();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    await act(async () => {
      hydrateRoot(
        container,
        <SessionProviderContext.Provider
          value={value({
            status: 'authenticated',
            member: { id: 1, role: 'ROLE_TEACHER' } as never,
          })}
        >
          <Probe />
        </SessionProviderContext.Provider>,
        { onRecoverableError }
      );
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    // 하이드레이션이 끝난 뒤에는 실제 값을 쓴다.
    expect(container.textContent).toBe('authenticated');
  });

  it('T-HYD-2 서버 상태 값이 없는 값(옛 시험·다른 공급자)은 그대로 돌려준다', () => {
    const html = renderToString(
      <SessionProviderContext.Provider
        value={value({ status: 'authenticated', ssrStatus: undefined })}
      >
        <Probe />
      </SessionProviderContext.Provider>
    );
    expect(html).toContain('authenticated');
  });
});
