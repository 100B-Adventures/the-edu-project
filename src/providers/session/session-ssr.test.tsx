import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import {
  SessionProviderContext,
  useSession,
  type SessionContextValue,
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
      <SessionProviderContext.Provider
        value={value({ ssrStatus: 'loading' })}
      >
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
});
