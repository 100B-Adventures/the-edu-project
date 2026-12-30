import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { type RetroRow, RetroSection } from './retro-section';

const row = (day: number, extra: Partial<RetroRow> = {}): RetroRow => ({
  id: day,
  reflectDate: `2026-12-${day}`,
  mood: 'OKAY',
  text: `${day}일 회고`,
  teacherLetters: [],
  ...extra,
});

const letter = { id: 1, text: '편지 본문', at: '2026-12-21T09:00:00' };

/** 서버 순서(오름차순) 그대로 넘긴다. 편지를 누르면 읽음이 된다. */
const Harness = ({ rows }: { rows: RetroRow[] }) => {
  const [read, setRead] = useState(false);
  return (
    <RetroSection
      title="이번 주 회고"
      summary={null}
      onOpenLetter={() => setRead(true)}
      rows={rows.map((item) =>
        item.id === 21
          ? { ...item, teacherLetters: [{ ...letter, unread: !read }] }
          : item
      )}
    />
  );
};

const shownDays = () =>
  screen
    .getAllByTestId('perf-retro-card')
    .map((card) => card.textContent?.match(/(\d+)일 회고/)?.[1]);

describe('회고 목록 순서와 접힘', () => {
  const week = [21, 22, 23, 24, 25, 26].map((day) => row(day));

  it('최신 날부터 4개를 보이고, 접힌 쪽에 안 읽은 편지가 있으면 함께 보인다', () => {
    render(<Harness rows={week} />);
    expect(shownDays()).toEqual(['26', '25', '24', '23', '21']);
  });

  it('접힌 쪽 날의 편지를 눌러 읽어도 그 카드는 남는다', async () => {
    render(<Harness rows={week} />);
    await userEvent.click(screen.getByRole('button', { name: /안 읽음/ }));
    expect(screen.queryByText('새 편지')).toBeNull();
    expect(shownDays()).toEqual(['26', '25', '24', '23', '21']);
    expect(screen.getByText('편지 본문')).toBeVisible();
  });

  it('더 보기를 누르면 나머지와 지난주에 받아 온 행이 같은 순서로 이어진다', async () => {
    // 지난주 행은 뒤에 덧붙어 들어온다(performance-page olderRows)
    render(<Harness rows={[...week, row(14), row(15)]} />);
    await userEvent.click(screen.getByTestId('perf-retro-more'));
    expect(shownDays()).toEqual([
      '26',
      '25',
      '24',
      '23',
      '22',
      '21',
      '15',
      '14',
    ]);
  });

  it('안 읽은 편지 단추의 이름에 본문과 시각이 남는다', () => {
    render(<Harness rows={week} />);
    const button = screen.getByRole('button', { name: /안 읽음/ });
    expect(button).toHaveAccessibleName(/편지 본문/);
    expect(button).toHaveAccessibleName(/12\/21 09:00/);
  });

  it('이름 없는 편지와 번호가 같은 빠른 메시지의 key 가 겹치지 않는다', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <RetroSection
        title="이번 주 회고"
        summary={null}
        rows={[
          row(21, {
            teacherLetters: [
              { ...letter, teacherName: '' },
              { ...letter, text: '빠른 메시지', source: 'message' },
            ],
          }),
        ]}
      />
    );
    expect(error.mock.calls.flat().join(' ')).not.toMatch(/same key/);
    error.mockRestore();
  });
});
