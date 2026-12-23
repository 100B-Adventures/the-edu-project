import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useLeaveGuard } from './use-leave-guard';

const keep = vi.fn();
const clicked = vi.fn();

const Page = ({ dirty }: { dirty: boolean }) => (
  <>
    {useLeaveGuard(dirty, keep)}
    <a
      href="/dashboard/student"
      onClick={(event) => {
        clicked();
        event.preventDefault();
      }}
    >
      내 학습
    </a>
  </>
);

describe('저장 안 한 채 나가기 확인(PRD AC-73f)', () => {
  afterEach(() => vi.clearAllMocks());

  it('바뀐 것이 있으면 메뉴 누름을 잡고, 계속 쓰기는 머문다', () => {
    render(<Page dirty />);
    fireEvent.click(screen.getByText('내 학습'));
    expect(clicked).not.toHaveBeenCalled();
    expect(screen.getByTestId('note-leave-confirm')).toHaveTextContent(
      '저장하지 않은 내용이 있어요'
    );
    fireEvent.click(screen.getByRole('button', { name: '계속 쓰기' }));
    expect(screen.queryByTestId('note-leave-confirm')).toBeNull();
    expect(clicked).not.toHaveBeenCalled();
  });

  it('그냥 나가기는 초안을 남기고 누른 곳으로 간다', async () => {
    render(<Page dirty />);
    fireEvent.click(screen.getByText('내 학습'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '그냥 나가기' }));
    });
    expect(keep).toHaveBeenCalledTimes(1);
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('브라우저 뒤로 가기도 묻는다', () => {
    render(<Page dirty />);
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByTestId('note-leave-confirm')).toBeInTheDocument();
  });

  it('거절: 바뀐 것이 없으면 묻지 않는다', () => {
    render(<Page dirty={false} />);
    fireEvent.click(screen.getByText('내 학습'));
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('note-leave-confirm')).toBeNull();
  });
});
