import { StrictMode } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { rememberJustConnected } from '../model/just-connected';
import { JustConnectedNotice } from './just-connected-notice';

describe('연결 직후 안내(A406)', () => {
  it('그 수업에서 한 번만 보인다', () => {
    rememberJustConnected({ studyRoomId: 7, teacherName: '김도윤' });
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
    rememberJustConnected({ studyRoomId: 7, teacherName: '김도윤' });
    render(<JustConnectedNotice studyRoomId={8} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
