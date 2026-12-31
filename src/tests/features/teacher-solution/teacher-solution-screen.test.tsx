import type { ReactNode } from 'react';

import { teacherSolutionRepository } from '@/entities/solution-note';
import { TeacherSolutionScreen } from '@/features/solution-note/teacher/teacher-solution-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('@/store', () => ({
  useMemberStore: (pick: (state: unknown) => unknown) =>
    pick({ member: { id: 7 } }),
}));

const solution = (current: number, oldPins = 0) => ({
  solutionNoteId: 3,
  studentId: 5,
  studentName: '한서연',
  title: '외분점 7번',
  question: { number: 7, text: '문제 글', imageUrl: null, choices: null },
  submittedAnswer: '3',
  correct: true,
  currentVersionNo: current,
  submittedAt: '2026-12-31T17:10:00',
  versions: Array.from({ length: current }, (_, i) => ({
    versionNo: i + 1,
    createdAt: '2026-12-31T17:10:00',
    pngUrl: `https://cdn/v${i + 1}.png`,
    pinCount: i + 1 < current ? oldPins : 0,
  })),
});

const pin = (id: number) => ({
  id,
  versionNo: 1,
  x: 0.3,
  y: 0.4,
  body: `핀 글 ${id}`,
  status: 'OPEN' as const,
  authorKind: 'TEACHER' as const,
  createdAt: '2026-12-31T17:20:00',
  author: { memberId: 7, name: '김지훈', profileImageUrl: null },
});

const show = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TeacherSolutionScreen
        studentId={5}
        noteId={3}
      />
    </QueryClientProvider>
  );

const tapPaper = async () => {
  const image = await screen.findByAltText('한서연 학생이 낸 풀이');
  await waitFor(() => expect(image.className).toContain('cursor-crosshair'));
  image.getBoundingClientRect = () =>
    ({ left: 10, top: 20, width: 400, height: 800 }) as DOMRect;
  fireEvent.click(image, { clientX: 258, clientY: 180 });
};

const write = (text: string) =>
  fireEvent.change(screen.getByPlaceholderText('이 자리에 남길 핀'), {
    target: { value: text },
  });

describe('t.solnote 선생님 풀이 핀', () => {
  beforeEach(() => {
    search = '';
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue(
      solution(1)
    );
    vi.spyOn(teacherSolutionRepository, 'getPins').mockResolvedValue([]);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('TSP-U1 누른 자리를 그림 기준 0~1 로 보고 있는 판 번호와 함께 저장한다', async () => {
    const add = vi
      .spyOn(teacherSolutionRepository, 'addPin')
      .mockResolvedValue(pin(1));
    show();
    await tapPaper();
    write('여기부터 다시');
    fireEvent.click(screen.getByRole('button', { name: '핀 꽂기' }));
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(3, {
        versionNo: 1,
        x: 0.62,
        y: 0.2,
        body: '여기부터 다시',
      })
    );
  });

  it('TSP-U2 저장에 실패하면 글이 남고 다시 누를 수 있다', async () => {
    vi.spyOn(teacherSolutionRepository, 'addPin').mockRejectedValue(
      new Error('500')
    );
    show();
    await tapPaper();
    write('남아야 하는 글');
    fireEvent.click(screen.getByRole('button', { name: '핀 꽂기' }));
    expect(
      await screen.findByText('핀을 꽂지 못했어요. 쓴 글은 그대로 있어요.')
    ).toBeTruthy();
    expect(
      (screen.getByPlaceholderText('이 자리에 남길 핀') as HTMLTextAreaElement)
        .value
    ).toBe('남아야 하는 글');
    expect(
      (screen.getByRole('button', { name: '핀 꽂기' }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
  });

  it('TSP-U3 두 번 눌러도 요청은 하나다', async () => {
    const add = vi
      .spyOn(teacherSolutionRepository, 'addPin')
      .mockReturnValue(new Promise(() => {}));
    show();
    await tapPaper();
    write('한 번만');
    const form = screen
      .getByPlaceholderText('이 자리에 남길 핀')
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: '꽂는 중' })).toBeTruthy();
  });

  it('TSP-U4 고친 풀이에는 옛 핀을 그리지 않고 단추로만 간다', async () => {
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue(
      solution(2, 2)
    );
    const pins = vi.spyOn(teacherSolutionRepository, 'getPins');
    show();
    fireEvent.click(
      await screen.findByRole('button', {
        name: '고치기 전 풀이에 남은 핀 2개 보기',
      })
    );
    expect(push).toHaveBeenCalledWith(
      '/dashboard/teacher/students/5/solutions/3?versionNo=1'
    );
    expect(pins).toHaveBeenCalledWith(3, 2);
    expect(screen.queryByTestId('pin-marker')).toBeNull();
  });

  it('TSP-U5 고치기 전 풀이에서는 새로 꽂지 못하고 내 핀 거두기는 된다', async () => {
    search = 'versionNo=1';
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue(
      solution(2, 1)
    );
    vi.spyOn(teacherSolutionRepository, 'getPins').mockResolvedValue([pin(1)]);
    const update = vi
      .spyOn(teacherSolutionRepository, 'updatePin')
      .mockResolvedValue({ ...pin(1), status: 'HIDDEN' });
    show();
    fireEvent.click(await screen.findByRole('button', { name: '거두기' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith(3, 1, 1, 'HIDDEN'));
    expect(screen.getByAltText('고치기 전 풀이').className).not.toContain(
      'cursor-crosshair'
    );
  });

  it('TSP-U6 핀을 못 불러오면 꽂지 못하고 다시 불러오기가 있다', async () => {
    vi.spyOn(teacherSolutionRepository, 'getPins').mockRejectedValue(
      new Error('500')
    );
    show();
    expect(
      await screen.findByRole('button', { name: '다시 불러오기' })
    ).toBeTruthy();
    fireEvent.click(screen.getByAltText('한서연 학생이 낸 풀이'), {
      clientX: 5,
      clientY: 5,
    });
    expect(screen.queryByPlaceholderText('이 자리에 남길 핀')).toBeNull();
  });

  it('TSP-U7 저장 응답 뒤 다시 받는 동안 눌러도 같은 글이 남지 않고 새 자리의 글은 지워지지 않는다', async () => {
    const add = vi
      .spyOn(teacherSolutionRepository, 'addPin')
      .mockResolvedValue(pin(1));
    show();
    await tapPaper();
    write('한 번만');
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(teacherSolutionRepository.getPins).mockImplementation(
      async () => {
        await gate;
        return [pin(1)];
      }
    );
    fireEvent.click(screen.getByRole('button', { name: '핀 꽂기' }));
    await waitFor(() =>
      expect(screen.queryByDisplayValue('한 번만')).toBeNull()
    );

    await tapPaper();
    const field = screen.getByPlaceholderText(
      '이 자리에 남길 핀'
    ) as HTMLTextAreaElement;
    expect(field.value).toBe('');
    write('두 번째 글');
    release();
    await waitFor(() =>
      expect(teacherSolutionRepository.getDetail).toHaveBeenCalledTimes(2)
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByDisplayValue('두 번째 글')).toBeTruthy();
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('TSP-U8 읽는 칸의 글쓴이는 "이름 선생님" 이고 닫으면 초점이 연 핀으로 돌아온다', async () => {
    vi.spyOn(teacherSolutionRepository, 'getPins').mockResolvedValue([pin(1)]);
    show();
    const marker = await screen.findByTestId('pin-marker');
    fireEvent.click(marker);
    expect(await screen.findByText('김지훈 선생님')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('pin-marker'))
    );
  });

  it('TSP-U9 쓰는 중에 자리를 옮기면 초점이 글칸으로 돌아온다', async () => {
    show();
    await tapPaper();
    const field = screen.getByPlaceholderText('이 자리에 남길 핀');
    field.blur();
    fireEvent.click(screen.getByAltText('한서연 학생이 낸 풀이'), {
      clientX: 100,
      clientY: 400,
    });
    await waitFor(() => expect(document.activeElement).toBe(field));
  });
});
