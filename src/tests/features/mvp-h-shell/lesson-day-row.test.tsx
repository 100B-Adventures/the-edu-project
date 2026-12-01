import type { ReactNode } from 'react';

import { LessonDayRow } from '@/features/teaching-lesson/components/lesson-day-row';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const doc = JSON.stringify({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: '평균변화율에서 Δx 를 0 으로' }],
    },
    { type: 'image', attrs: { src: 'https://x.test/a.jpg' } },
    { type: 'image', attrs: { src: 'https://x.test/b.jpg' } },
  ],
});

const detail = vi.hoisted(() => vi.fn());
vi.mock('@/features/study-notes/hooks', () => ({
  useGetStudentNoteDetail: (id: number) => detail(id),
}));
vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt}
      src={src}
    />
  ),
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('대조표 #62·#143 날짜 줄 펼침과 판서 넘겨 보기 (LS3·LS4)', () => {
  afterEach(() => {
    cleanup();
    detail.mockReset();
  });

  it('접힌 줄은 상세를 부르지 않고, 누르면 그 자리에서 요점·판서가 펼쳐지고 자세히 링크가 있다', () => {
    detail.mockReturnValue({ data: { content: doc }, isPending: false });
    render(
      <ul>
        <LessonDayRow
          studyRoomId={7}
          note={{
            id: 11,
            title: '미분계수와 도함수',
            taughtAt: '2026-11-17T19:00:00',
          }}
          dateLabel="11/17"
        />
      </ul>
    );
    expect(detail).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /미분계수와 도함수/ }));
    expect(screen.getByText('평균변화율에서 Δx 를 0 으로')).toBeTruthy();
    expect(screen.getByText('판서 1/2장')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: '자세히' }).getAttribute('href')
    ).toContain('/11');
  });

  it('다음 장·이전 장 버튼으로 판서를 넘기고, 끝에서 처음으로 돌아온다', () => {
    detail.mockReturnValue({ data: { content: doc }, isPending: false });
    render(
      <ul>
        <LessonDayRow
          studyRoomId={7}
          note={{ id: 11, title: '수업', taughtAt: '2026-11-17T19:00:00' }}
          dateLabel="11/17"
          defaultOpen
        />
      </ul>
    );
    fireEvent.click(screen.getByRole('button', { name: '11/17 판서 다음 장' }));
    expect(screen.getByText('판서 2/2장')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '11/17 판서 다음 장' }));
    expect(screen.getByText('판서 1/2장')).toBeTruthy();
  });

  it('판서도 요점도 없으면 빈 문구가 보인다', () => {
    detail.mockReturnValue({ data: { content: '' }, isPending: false });
    render(
      <ul>
        <LessonDayRow
          studyRoomId={7}
          note={{ id: 12, title: '빈 수업', taughtAt: '2026-11-18T19:00:00' }}
          dateLabel="11/18"
          defaultOpen
        />
      </ul>
    );
    expect(screen.getByText('아직 올라온 판서나 요점이 없어요.')).toBeTruthy();
  });
});
