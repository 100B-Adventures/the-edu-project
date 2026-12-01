import { NoticeList } from '@/features/study-rooms/components/office/notice-list';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ notices: vi.fn() }));

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useNoticesQuery: () => mocks.notices(),
  useNoticeMutations: () => ({
    remove: { mutate: vi.fn(), isPending: false },
    create: { mutate: vi.fn(), isPending: false },
  }),
}));

const notice = (id: number, body: string) => ({
  id,
  title: `공지 ${id}`,
  body,
  pinned: false,
  authorName: '김지훈',
  regDate: '2026-11-20T09:00:00',
});

const loaded = (list: ReturnType<typeof notice>[]) => ({
  data: list,
  isError: false,
  isPending: false,
  refetch: vi.fn(),
});

describe('공지 탭 긴 글 (E-ROOM-5 / t.room 긴 글)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('120자를 넘는 공지는 세 줄로 접혀 있고 펼치기를 누르면 펴지고 접기로 돌아온다', () => {
    mocks.notices.mockReturnValue(loaded([notice(1, '가'.repeat(200))]));
    render(
      <NoticeList
        roomId={7}
        role="student"
      />
    );
    const body = screen.getByTestId('notice-body');
    expect(body.className).toContain('line-clamp-3');
    fireEvent.click(screen.getByRole('button', { name: '펼치기' }));
    expect(screen.getByTestId('notice-body').className).not.toContain(
      'line-clamp-3'
    );
    fireEvent.click(screen.getByRole('button', { name: '접기' }));
    expect(screen.getByTestId('notice-body').className).toContain(
      'line-clamp-3'
    );
  });

  it('짧은 공지에는 펼치기 버튼이 없다', () => {
    mocks.notices.mockReturnValue(loaded([notice(1, '짧은 글')]));
    render(
      <NoticeList
        roomId={7}
        role="student"
      />
    );
    expect(screen.queryByRole('button', { name: '펼치기' })).toBeNull();
  });

  it('선생님: 공지가 0건이면 첫 공지 쓰기 버튼이 있고, 누르면 입력 칸이 열리고 취소로 닫힌다', () => {
    mocks.notices.mockReturnValue(loaded([]));
    render(
      <NoticeList
        roomId={7}
        role="teacher"
      />
    );
    expect(screen.queryByLabelText('공지 제목')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '첫 공지 쓰기' }));
    expect(screen.getByLabelText('공지 제목')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(screen.queryByLabelText('공지 제목')).toBeNull();
    expect(screen.getByRole('button', { name: '첫 공지 쓰기' })).toBeTruthy();
  });

  it('선생님: 공지가 있으면 공지 쓰기 버튼으로 입력 칸을 열고, 학생에게는 쓰기 버튼이 없다', () => {
    mocks.notices.mockReturnValue(loaded([notice(1, '짧은 글')]));
    const first = render(
      <NoticeList
        roomId={7}
        role="teacher"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '공지 쓰기' }));
    expect(screen.getByLabelText('공지 내용')).toBeTruthy();
    first.unmount();
    render(
      <NoticeList
        roomId={7}
        role="student"
      />
    );
    expect(screen.queryByRole('button', { name: /공지 쓰기/ })).toBeNull();
  });
});
