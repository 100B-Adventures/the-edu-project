import { AuthError } from '@/shared/lib/error';
import { useMemberStore } from '@/store';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WriteFormArea } from './homework-write-form-area';
import { StudentHomeworkFormProvider } from './student-form-provider';

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock(
  '@/features/homework/hooks/student/useStudentHomeworkMutations',
  () => ({
    usePostStudentHomework: () => ({
      mutate: mocks.mutate,
      isPending: false,
    }),
  })
);
vi.mock('@/shared/components/editor', () => ({
  TextEditor: ({
    value,
    onChange,
  }: {
    value: { text?: string };
    onChange: (next: unknown) => void;
  }) => (
    <textarea
      aria-label="과제"
      value={value?.text ?? ''}
      onChange={(event) =>
        onChange({ type: 'doc', text: event.target.value, content: [] })
      }
    />
  ),
  prepareContentForSave: (content: unknown) => ({
    contentString: JSON.stringify(content),
    mediaIds: [],
  }),
}));
vi.mock('../schemas/create', async () => {
  const { z } = await import('zod');
  return {
    StudentHomeworkFormSchema: z.object({
      studyRoomId: z.number(),
      homeworkId: z.number(),
      content: z.any(),
    }),
  };
});

const renderForm = () =>
  render(
    <StudentHomeworkFormProvider
      studyRoomId={1}
      homeworkId={2}
    >
      <WriteFormArea
        studyRoomId={1}
        homeworkId={2}
      />
    </StudentHomeworkFormProvider>
  );

describe('P-01 로그인이 만료된 채 과제 제출', () => {
  const assign = vi.fn();
  const original = window.location;

  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    useMemberStore.setState({ member: { id: 7 } as never });
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { pathname: '/study-rooms/1/homework/2', search: '', assign },
    });
    mocks.mutate.mockImplementation((_body, options) =>
      options.onError(new AuthError('SESSION_EXPIRED'))
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: original,
    });
  });

  it('[P-01 거절] 글이 남고 로그인으로 갔다가 다시 오면 그 글로 이어 제출한다', async () => {
    const first = renderForm();
    fireEvent.change(screen.getByLabelText('과제'), {
      target: { value: '열심히 쓴 풀이' },
    });
    await act(() => vi.advanceTimersByTimeAsync(0));
    await act(async () => {
      fireEvent.click(screen.getByTestId('homework-submit-button'));
    });

    expect(screen.getByLabelText('과제')).toHaveValue('열심히 쓴 풀이');
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(assign).toHaveBeenCalledWith(
      `/login?from=${encodeURIComponent('/study-rooms/1/homework/2')}`
    );

    first.unmount();
    renderForm();
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByLabelText('과제')).toHaveValue('열심히 쓴 풀이');
    // 한 번 되살린 글은 기기에 남기지 않는다(옛 초안이 새 글을 덮지 않게).
    expect(window.localStorage.length).toBe(0);
  });
});
