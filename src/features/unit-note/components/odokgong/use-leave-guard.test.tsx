import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLeaveGuard } from './use-leave-guard';

const keep = vi.fn();
const clicked = vi.fn();
let release: () => Promise<void>;

const Page = ({ dirty }: { dirty: boolean }) => {
  const guard = useLeaveGuard(dirty, keep);
  release = guard.release;
  return (
    <>
      {guard.dialog}
      <a
        href="/menu"
        onClick={(event) => {
          clicked();
          event.preventDefault();
          window.history.pushState(null, '', '/menu');
        }}
      >
        내 학습
      </a>
    </>
  );
};

const at = (path: string) =>
  waitFor(() => expect(window.location.pathname).toBe(path));
const back = async (path: string) => {
  act(() => window.history.back());
  await at(path);
};

describe('저장 안 한 채 나가기 확인(PRD AC-73f)', () => {
  beforeEach(() => {
    window.history.pushState(null, '', '/notes');
    window.history.pushState(null, '', '/write');
  });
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

  it('그냥 나가기는 초안을 남기고 가며, 뒤로 한 번이면 쓰던 화면이다', async () => {
    render(<Page dirty />);
    fireEvent.click(screen.getByText('내 학습'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '그냥 나가기' }));
    });
    await at('/menu');
    expect(keep).toHaveBeenCalledTimes(1);
    expect(clicked).toHaveBeenCalledTimes(1);
    await back('/write');
    await back('/notes');
  });

  it('새 노트 저장 → 목록 → 뒤로 = 쓰기 화면이 아니다', async () => {
    const view = render(<Page dirty />);
    view.rerender(<Page dirty={false} />);
    await act(() => release());
    window.history.replaceState(null, '', '/list');
    view.unmount();
    await back('/notes');
  });

  it('보기에서 저장 → 메뉴 → 뒤로 = 보기 한 번, 그 앞 한 번', async () => {
    const view = render(<Page dirty />);
    view.rerender(<Page dirty={false} />);
    await act(() => release());
    fireEvent.click(screen.getByText('내 학습'));
    expect(window.location.pathname).toBe('/menu');
    await back('/write');
    await back('/notes');
  });

  it('브라우저 뒤로 가기도 묻고, 창이 뜬 채 한 번 더 눌러도 안 나간다', async () => {
    render(<Page dirty />);
    act(() => window.history.back());
    await screen.findByTestId('note-leave-confirm');
    act(() => window.history.back());
    await at('/write');
    expect(screen.getByTestId('note-leave-confirm')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '그냥 나가기' }));
    });
    await at('/notes');
  });

  it('거절: 바뀐 것이 없으면 묻지 않는다', () => {
    render(<Page dirty={false} />);
    fireEvent.click(screen.getByText('내 학습'));
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('note-leave-confirm')).toBeNull();
  });
});

describe('같은 화면의 다른 주소가 위에 쌓인 뒤 고침이 끝난다', () => {
  it('T-NLG-PIN 뒤로 가지 않아 방금 온 핀 주소가 남는다', () => {
    window.history.pushState(null, '', '/write?pinId=1');
    const view = render(<Page dirty />);
    // 다른 핀 알림: 앱 라우터가 표시 없는 칸을 위에 쌓는다.
    window.history.pushState(null, '', '/write?pinId=2');
    const backSpy = vi.spyOn(window.history, 'back');
    view.rerender(<Page dirty={false} />);
    expect(backSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?pinId=2');
    backSpy.mockRestore();
  });
});
