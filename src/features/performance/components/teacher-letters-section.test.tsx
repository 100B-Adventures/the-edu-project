import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TeacherLettersSection } from './teacher-letters-section';

const page = (items: unknown[]) =>
  ({ items, nextCursor: null, totalUnread: items.length }) as never;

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
    render(<TeacherLettersSection />);
    expect(
      await screen.findByTestId('teacher-letters-unread')
    ).toHaveTextContent('1');
    await userEvent.click(screen.getByRole('button', { name: /조성진 편지/ }));
    await waitFor(() =>
      expect(screen.queryByTestId('teacher-letters-unread')).toBeNull()
    );
    expect(mark).toHaveBeenCalledWith(1);
  });
  it('T-ELM-PF9 거절: 편지가 없으면 칸을 그리지 않는다', async () => {
    vi.spyOn(backendExtras, 'myLetters').mockResolvedValue(page([]));
    const { container } = render(<TeacherLettersSection />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
