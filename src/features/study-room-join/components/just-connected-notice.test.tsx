import { StrictMode } from 'react';

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rememberJustConnected } from '../model/just-connected';
import { JustConnectedNotice } from './just-connected-notice';

const mocks = vi.hoisted(() => ({ member: { id: 1 } }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: mocks.member }),
}));

describe('연결 직후 안내(A406)', () => {
  beforeEach(() => {
    mocks.member = { id: 1 };
    window.sessionStorage.clear();
  });

  it('N6 회원이 바뀌면 앞 회원의 안내를 보이지 않고 지운다', () => {
    rememberJustConnected({
      memberId: 1,
      studyRoomId: 7,
      teacherName: '김도윤',
    });
    mocks.member = { id: 2 };
    render(<JustConnectedNotice studyRoomId={7} />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(window.sessionStorage.getItem('odokgong.just-connected')).toBeNull();
  });

  it('그 수업에서 한 번만 보인다', () => {
    rememberJustConnected({
      memberId: 1,
      studyRoomId: 7,
      teacherName: '김도윤',
    });
    const first = render(
      <StrictMode>
        <JustConnectedNotice studyRoomId={7} />
      </StrictMode>
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      '김도윤 선생님과 연결됐어요'
    );
    first.unmount();
    render(<JustConnectedNotice studyRoomId={7} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('다른 수업에서는 보이지 않는다', () => {
    rememberJustConnected({
      memberId: 1,
      studyRoomId: 7,
      teacherName: '김도윤',
    });
    render(<JustConnectedNotice studyRoomId={8} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
