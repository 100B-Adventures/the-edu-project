import type { ReactNode } from 'react';

import { QuickMessage } from '@/features/teaching-lesson/components/student-detail/quick-message';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useSentMessagesQuery: () => ({ data: [] }),
  useSendMessageMutation: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  showBottomToast: (message: string) => mocks.toast(message),
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('대조표 #145·#146 선생님 학생 상세 피드백 (TS2~TS5)', () => {
  beforeEach(() => mocks.mutate.mockReset());
  afterEach(cleanup);

  it('TS5 빠른 문구를 누르면 입력칸이 채워지고 전송은 일어나지 않는다', () => {
    render(
      <QuickMessage
        studentId={3}
        roomId={7}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '내일 같이 보자' }));
    expect(
      (screen.getByLabelText('직접 쓰는 피드백') as HTMLTextAreaElement).value
    ).toBe('7번 외분점, 내일 같이 그림부터 다시 보자.');
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('TS2·TS4 붙임 칩이 보이고 ×로 뺄 수 있고, 보낼 때 attachments 가 함께 간다', () => {
    const onRemove = vi.fn();
    render(
      <QuickMessage
        studentId={3}
        roomId={7}
        attachments={[{ type: 'NOTE_PAGE', id: '11', label: '도함수 정의' }]}
        onRemoveAttachment={onRemove}
      />
    );
    expect(screen.getByText('붙임: 도함수 정의')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('직접 쓰는 피드백'), {
      target: { value: '잘했어' },
    });
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    expect(mocks.mutate.mock.calls[0]?.[0].input).toMatchObject({
      templateCode: 'CUSTOM',
      body: '잘했어',
      attachments: [{ type: 'NOTE_PAGE', id: '11' }],
    });
    fireEvent.click(
      screen.getByRole('button', { name: '붙인 것 빼기 도함수 정의' })
    );
    expect(onRemove).toHaveBeenCalled();
  });

  it('입력이 비면 보내지 않고 "남길 말을 써 주세요" 를 알린다(시안 t-student.html:162, 거절 경로)', () => {
    mocks.toast.mockReset();
    render(
      <QuickMessage
        studentId={3}
        roomId={7}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith('남길 말을 써 주세요');
  });

  it('막힌 곳은 이름을 함께 보내고 200자를 넘으면 잘라 보낸다(노트는 이름 없이)', () => {
    render(
      <QuickMessage
        studentId={3}
        roomId={7}
        attachments={[
          { type: 'STUCK', id: '4', label: `${'가'.repeat(199)}🙂끝` },
          { type: 'STUCK', id: '5', label: '외분점 멈춤' },
          { type: 'SOLUTION_NOTE', id: '9', label: '7번 풀이' },
        ]}
      />
    );
    fireEvent.change(screen.getByLabelText('직접 쓰는 피드백'), {
      target: { value: '다시 보자' },
    });
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    expect(mocks.mutate.mock.calls[0]?.[0].input.attachments).toEqual([
      { type: 'STUCK', id: '4', label: '가'.repeat(199) },
      { type: 'STUCK', id: '5', label: '외분점 멈춤' },
      { type: 'SOLUTION_NOTE', id: '9' },
    ]);
  });
});
