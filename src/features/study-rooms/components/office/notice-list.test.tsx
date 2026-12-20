import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { NoticeList } from './notice-list';

const mocks = vi.hoisted(() => ({
  query: {
    data: [] as unknown[],
    error: null as unknown,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  },
  mutate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useNoticesQuery: () => mocks.query,
  useNoticeMutations: () => ({
    create: { mutate: mocks.mutate, isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/ui')>()),
  showBottomToast: mocks.toast,
}));

describe('교무실 공지 장애 문구(시안 E-ROOM-1·3·4, D7-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.data = [];
    mocks.query.error = null;
    mocks.query.isError = false;
    mocks.query.isPending = false;
  });

  test('T-EDG-ROOM-3 공지 0건이면 선생님은 "아직 공지가 없어요" 와 "첫 공지 쓰기" 를 본다', () => {
    renderWithProviders(
      <NoticeList
        roomId={759}
        role="teacher"
      />
    );
    expect(screen.getByText('아직 공지가 없어요')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '첫 공지 쓰기' })
    ).toBeInTheDocument();
  });

  test('T-EDG-ROOM-3b 학생은 쓰기 버튼 없이 안내만 본다(거절 경로)', () => {
    renderWithProviders(
      <NoticeList
        roomId={759}
        role="student"
      />
    );
    expect(screen.getByText('아직 공지가 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '첫 공지 쓰기' })).toBeNull();
  });

  test('T-EDG-ROOM-1 403 이면 "이 방의 구성원이 아니에요" 한 장을 보인다', () => {
    mocks.query.isError = true;
    mocks.query.error = { response: { status: 403 } };
    renderWithProviders(
      <NoticeList
        roomId={759}
        role="student"
      />
    );
    expect(screen.getByText('이 방의 구성원이 아니에요')).toBeInTheDocument();
  });

  test('T-EDG-ROOM-4 공지 저장이 실패하면 "저장하지 못했어요 · 다시" 줄이 남고 입력은 지워지지 않는다', async () => {
    mocks.mutate.mockImplementation((_input, options) => options.onError());
    renderWithProviders(
      <NoticeList
        roomId={759}
        role="teacher"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '첫 공지 쓰기' }));
    fireEvent.change(screen.getByLabelText('공지 제목'), {
      target: { value: '내일 휴강' },
    });
    fireEvent.change(screen.getByLabelText('공지 내용'), {
      target: { value: '내일은 쉽니다' },
    });
    fireEvent.click(screen.getByRole('button', { name: '공지 올리기' }));
    await waitFor(() =>
      expect(screen.getByTestId('notice-save-failed')).toHaveTextContent(
        '저장하지 못했어요 · 다시'
      )
    );
    expect(screen.getByLabelText('공지 제목')).toHaveValue('내일 휴강');
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.stringContaining('저장하지 못했어요 · 다시')
    );
  });
});
