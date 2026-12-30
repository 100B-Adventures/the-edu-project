import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useTeacherLetters } from '../hooks/use-teacher-letters';
import { TeacherLettersSection } from './teacher-letters-section';

const page = (items: unknown[]) =>
  ({ items, nextCursor: null, totalUnread: items.length }) as never;

const Harness = () => {
  const { letters, open } = useTeacherLetters();
  return (
    <TeacherLettersSection
      letters={letters.map((item) => ({
        id: item.id,
        text: item.body,
        at: item.createdAt,
        teacherName: item.teacherName,
        unread: !item.read,
      }))}
      onOpen={(id) => void open(id)}
    />
  );
};

describe('선생님 편지(FDD PF9·TD16)', () => {
  it('T-ELM-PF9 누르면 읽음 처리하고 안 읽은 수가 줄어든다', async () => {
    vi.spyOn(backendExtras, 'myLetters').mockResolvedValue(
      page([
        {
          id: 1,
          kind: 'LETTER',
          body: '이번 주 잘했어요',
          teacherName: '조성진',
          createdAt: '',
          read: false,
        },
      ])
    );
    const mark = vi
      .spyOn(backendExtras, 'markLetterRead')
      .mockResolvedValue(true);
    render(<Harness />);
    expect(
      await screen.findByTestId('teacher-letters-unread')
    ).toHaveTextContent('1');
    await userEvent.click(screen.getByRole('button', { name: /조성진/ }));
    await waitFor(() =>
      expect(screen.queryByTestId('teacher-letters-unread')).toBeNull()
    );
    expect(mark).toHaveBeenCalledWith(1);
  });
  it('T-ELM-PF9 거절: 편지가 없으면 칸을 그리지 않는다', async () => {
    vi.spyOn(backendExtras, 'myLetters').mockResolvedValue(page([]));
    const { container } = render(<Harness />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  const two = () =>
    page(
      [1, 2].map((id) => ({
        id,
        kind: 'LETTER',
        body: `${id}번 편지`,
        teacherName: '조성진',
        createdAt: '',
        read: false,
      }))
    );

  it('안 읽은 수는 이 칸에 있는 편지만 센다', () => {
    render(
      <TeacherLettersSection
        letters={[{ id: 2, text: '남은 편지', at: '', unread: true }]}
        onOpen={vi.fn()}
      />
    );
    expect(screen.getByTestId('teacher-letters-unread')).toHaveTextContent('1');
  });

  it('응답 전에 두 번 눌러도 읽음 요청은 한 번이다', async () => {
    vi.spyOn(backendExtras, 'myLetters').mockResolvedValue(two());
    const mark = vi
      .spyOn(backendExtras, 'markLetterRead')
      .mockReturnValue(new Promise<boolean>(() => {}));
    mark.mockClear();
    render(<Harness />);
    const button = await screen.findByRole('button', { name: /1번 편지/ });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(mark).toHaveBeenCalledTimes(1);
  });
});
