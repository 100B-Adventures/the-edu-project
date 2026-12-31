import type { ReactNode } from 'react';

import { handwritingRepository } from '@/entities/handwriting';
import {
  solutionNoteRepository,
  teacherSolutionRepository,
} from '@/entities/solution-note';
import { VersionPaperUnderlay } from '@/features/solution-note/paper/paper-underlay';
import { TeacherSolutionScreen } from '@/features/solution-note/teacher/teacher-solution-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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

/** 종이 사진이 있는 풀이(t.solnote). 획 파일에 사진 자리가, 상세에 사진 주소가 있다. */
const withPhotos = () => ({
  ...solution(1),
  versions: [
    { ...solution(1).versions[0]!, strokesUrl: 'https://cdn/v1.json.gz?s=1' },
  ],
  paperPhotos: [{ mediaId: 'm-1', url: 'https://cdn/paper-1.jpg' }],
});

const payload = (photos: { mediaId: string }[], paperPhoto: string | null) => ({
  strokes: [],
  paperPhoto,
  photos: photos.map((photo, z) => ({
    id: `p${z}`,
    mediaId: photo.mediaId,
    x: 0.1,
    y: 0.25,
    w: 0.6,
    ar: 1.5,
    z,
  })),
});

const show = (
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) =>
  render(
    <QueryClientProvider client={client}>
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
    const card = await screen.findByRole('dialog');
    expect(within(card).getByText('김지훈 선생님')).toBeTruthy();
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

describe('t.solnote 종이 사진과 핀 목록', () => {
  beforeEach(() => {
    search = '';
    vi.spyOn(teacherSolutionRepository, 'getPins').mockResolvedValue([]);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('TSP-U-photo 풀이 그림 아래에 종이 사진을 학생이 놓은 자리와 크기로 깐다(모르는 사진 번호는 뺀다)', async () => {
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue(
      withPhotos()
    );
    const read = vi
      .spyOn(handwritingRepository, 'fetchStrokesPayload')
      .mockResolvedValue(
        payload([{ mediaId: 'm-1' }, { mediaId: 'other' }], null)
      );
    show();
    const photo = await screen.findByTestId('solution-paper-photo');
    expect(read).toHaveBeenCalledWith('https://cdn/v1.json.gz?s=1');
    expect(screen.getAllByTestId('solution-paper-photo')).toHaveLength(1);
    expect(photo.getAttribute('src')).toBe('https://cdn/paper-1.jpg');
    expect(photo.style.left).toBe('10%');
    expect(photo.style.marginTop).toBe('25%');
    expect(photo.style.width).toBe('60%');
    // 사진은 PNG 보다 앞서 그려지고(아래층) PNG 가 그 위에 선다.
    const png = screen.getByAltText('한서연 학생이 낸 풀이');
    expect(
      photo.compareDocumentPosition(png) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(png.className).toContain('relative');
  });

  it('TSP-U-legacy 획 파일에 통째로 든 옛 사진은 그림 data URL 일 때만 깐다', async () => {
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue({
      ...withPhotos(),
      paperPhotos: [],
    });
    const read = vi
      .spyOn(handwritingRepository, 'fetchStrokesPayload')
      .mockResolvedValue(payload([], 'https://evil.example/x.png'));
    const client = new QueryClient();
    show(client);
    const layer = await screen.findByTestId('solution-paper-underlay');
    // 부른 것만으로는 부족하다. 응답이 화면에 반영된 뒤에 없음을 본다.
    await waitFor(() =>
      expect(
        client.getQueryData([
          'solution-paper-strokes',
          'https://cdn/v1.json.gz?s=1',
        ])
      ).toBeDefined()
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(read).toHaveBeenCalled();
    expect(layer.querySelector('img')).toBeNull();
    cleanup();
    read.mockResolvedValue(payload([], 'data:image/jpeg;base64,AAAA'));
    show();
    await waitFor(() =>
      expect(
        screen.getByTestId('solution-paper-underlay').querySelector('img')
      ).not.toBeNull()
    );
  });

  it('TSP-U-list 핀 목록의 글쓴이도 읽는 칸처럼 선생님을 붙인다', async () => {
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue(
      solution(1)
    );
    vi.spyOn(teacherSolutionRepository, 'getPins').mockResolvedValue([pin(1)]);
    show();
    const row = await screen.findByTestId('teacher-pin-row');
    expect(row.textContent).toContain('김지훈 선생님');
  });

  it('TSP-U-number 앞 핀이 거둬졌으면 남은 핀은 2번, 새로 쓰는 핀은 3번이다', async () => {
    const detail = solution(1);
    vi.spyOn(teacherSolutionRepository, 'getDetail').mockResolvedValue({
      ...detail,
      versions: [{ ...detail.versions[0]!, teacherPinTotal: 2 }],
    });
    // 다른 선생님이 거둔 1번은 이 선생님의 목록에 오지 않는다.
    vi.spyOn(teacherSolutionRepository, 'getPins').mockResolvedValue([
      { ...pin(2), number: 2 },
    ]);
    show();
    const row = await screen.findByTestId('teacher-pin-row');
    expect(row.querySelector('b')?.textContent).toBe('2');
    await tapPaper();
    expect(screen.getByRole('dialog', { name: '핀 3 쓰기' })).toBeTruthy();
  });

  it('TSP-U-version-error 학생 화면에서 판 조회가 실패하면 사진 안내를 보인다', async () => {
    vi.spyOn(solutionNoteRepository, 'getVersion').mockRejectedValue(
      new Error('500')
    );
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
        }
      >
        <VersionPaperUnderlay
          noteId={3}
          versionNo={1}
          photos={[]}
        />
      </QueryClientProvider>
    );
    expect((await screen.findByRole('alert')).textContent).toContain(
      '종이 사진을 불러오지 못했어요'
    );
  });
});
