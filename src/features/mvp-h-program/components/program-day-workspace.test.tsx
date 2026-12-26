import { repository } from '@/entities/open-challenge';
import { solutionNoteRepository } from '@/entities/solution-note';
import { renderWithProviders } from '@/tests/utils';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { DayAlreadySubmittedError } from '../hooks/use-day-note-submit';
import { ProgramDayWorkspace, formatDayDate } from './program-day-workspace';

const mocks = vi.hoisted(() => ({
  track: { current: 'PAID' as string | undefined },
  programDay: vi.fn(),
  programDays: vi.fn(),
  submitProgramDay: vi.fn(),
  getLearningContext: vi.fn(),
  getLearningTarget: vi.fn(),
  teacherItems: { current: [] as unknown[] },
  drafts: new Map<string, string>(),
  submitNote: vi.fn(),
  unread: { current: false },
}));

vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: async (key: string, value: string) => {
    mocks.drafts.set(key, value);
  },
  loadNoteDraft: async (key: string, onError?: () => void) => {
    if (!mocks.unread.current) return mocks.drafts.get(key) ?? null;
    onError?.();
    return null;
  },
  clearNoteDraft: async (key: string) => mocks.drafts.delete(key) || true,
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({ member: { id: 7 } }),
}));
vi.mock('../hooks/use-day-note-submit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-day-note-submit')>()),
  useDayNoteSubmit: () => ({ submit: mocks.submitNote, consentDialog: null }),
}));

vi.mock('@/features/open-challenge/hooks/use-teacher-materials', () => ({
  useTeacherMaterials: () => ({
    data: mocks.teacherItems.current,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: mocks.track.current ? { track: mocks.track.current } : undefined,
  }),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: mocks,
}));
vi.mock('@/features/mvp-h-program/api/program-day-learning.repository', () => ({
  programDayLearningRepository: {
    getLearningContext: mocks.getLearningContext,
    getLearningTarget: mocks.getLearningTarget,
  },
}));
vi.mock('@/shared/components/drawing/model/drawing-storage', () => ({
  loadPageStrokes: vi.fn().mockResolvedValue([]),
  savePageStrokes: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  // jsdom 에는 canvas 2d 가 없다. 구조 시험은 칸 자리만 본다.
  DrawingCanvas: () => null,
}));

const OPEN_DAY = {
  dayNo: 22,
  title: '부정적분의 뜻',
  status: 'OPEN',
  videoUnlocked: false,
  submitted: false,
  referenceAnchors: [],
  date: '2026-11-20',
  assignments: [],
  done: false,
};

const SPLIT_KEY = 'odk.p58.vw';

/** DOM 순서: a 가 b 보다 앞(왼쪽·위)에 있다. */
const before = (a: HTMLElement, b: HTMLElement) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('p58.day 구조 (시안 p58-day.html 칸 순서, FDD 3.0.7 §19.12·§19.16)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.teacherItems.current = [];
    mocks.drafts.clear();
    mocks.unread.current = false;
    mocks.track.current = 'PAID';
    window.localStorage.removeItem(SPLIT_KEY);
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 600,
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      }
    );
    mocks.programDay.mockResolvedValue(OPEN_DAY);
    mocks.getLearningContext.mockResolvedValue({
      courseId: 9,
      studyRoomId: 31,
    });
    mocks.getLearningTarget.mockResolvedValue({
      courseId: 9,
      studyRoomId: 31,
      lessonId: 170,
      lessonTitle: '22일차',
    });
  });

  test('T-FRM-21 STRUCT testid 5개가 모두 있고 자료 칸 → 손잡이 → 작업면 순서다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await screen.findByRole('heading', {
      name: '부정적분의 뜻 · 개념노트 1쪽',
    });

    const page = screen.getByTestId('mvp-h-slice3-page');
    const material = screen.getByTestId('p58-material-pane');
    const splitter = screen.getByTestId('p58-splitter');
    const work = screen.getByTestId('p58-work-surface');
    const surface = screen.getByTestId('solution-drawing-surface');
    expect(page).toContainElement(material);
    expect(page).toContainElement(work);
    expect(work).toContainElement(surface);
    expect(before(material, splitter)).toBe(true);
    expect(before(splitter, work)).toBe(true);
  });

  test('T-FRM-21 자료 칸 안은 머리 → 자료 탭 → 자료 본문 → 참고 위치, 작업면 안은 도구 줄 → 패드 → 아래 막대 순서다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    const title = await screen.findByRole('heading', {
      name: '부정적분의 뜻 · 개념노트 1쪽',
    });
    expect(screen.getByText('22일차 · 11/20 금 · 오늘 과제')).toBeVisible();

    const tabs = screen.getByRole('tablist', { name: '참고 자료 고르기' });
    const body = screen.getByTestId('p58-material-empty');
    const anchors = screen.getByRole('heading', { name: /교재에서 쓸 것/ });
    expect(before(title, tabs)).toBe(true);
    expect(before(tabs, body)).toBe(true);
    expect(before(body, anchors)).toBe(true);
    expect(
      screen
        .getAllByRole('tab', { name: /내 교재|인강·교무실 영상|학원 프린트/ })
        .map((tab) => tab.textContent)
    ).toEqual(['내 교재', '인강·교무실 영상', '학원 프린트']);
    expect(screen.getByRole('button', { name: '+ 사진 올리기' })).toBeVisible();

    const toolbar = screen.getByRole('toolbar', { name: '필기 도구' });
    const surface = screen.getByTestId('solution-drawing-surface');
    const submit = screen.getByRole('button', { name: '개념노트 제출' });
    const oldNotes = screen.getByRole('link', { name: '예전 노트 보기' });
    expect(before(toolbar, surface)).toBe(true);
    expect(before(surface, oldNotes)).toBe(true);
    expect(before(oldNotes, submit)).toBe(true);
    expect(
      ['펜', '지우개', '되돌리기', '남색 펜', '주황 펜', '파랑 펜'].every(
        (name) => screen.getByRole('button', { name })
      )
    ).toBe(true);
  });

  test('T-FRM-21b 예전 노트 보기는 그날 단원(conceptNodeId)의 노트 방으로 가고, 단원을 모르면 내 노트 목록으로 간다 (M62)', async () => {
    mocks.programDay.mockResolvedValue({ ...OPEN_DAY, conceptNodeId: 77 });
    const first = renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await first.findByRole('heading', { name: /개념노트 1쪽/ });
    // 시험들이 조회 캐시를 같이 써서 앞 시험의 22일차가 먼저 보인다. 새 응답이 온 뒤를 본다.
    await waitFor(() =>
      expect(
        first.getByRole('link', { name: '예전 노트 보기' }).getAttribute('href')
      ).toBe('/dashboard/student/unit-notes/77')
    );
    first.unmount();

    mocks.programDay.mockResolvedValue({ ...OPEN_DAY, conceptNodeId: null });
    const second = renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await second.findByRole('heading', { name: /개념노트 1쪽/ });
    await waitFor(() =>
      expect(
        second
          .getByRole('link', { name: '예전 노트 보기' })
          .getAttribute('href')
      ).toBe('/dashboard/student/unit-notes')
    );
  });

  test('T-FRM-22 불러오는 중에도 틀 표식 5개가 남고 제출은 막힌다', () => {
    mocks.programDay.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    for (const id of [
      'mvp-h-slice3-page',
      'p58-material-pane',
      'p58-splitter',
      'p58-work-surface',
      'solution-drawing-surface',
    ])
      expect(screen.getByTestId(id)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      '오늘 할 일을 불러오는 중이에요.'
    );
    expect(
      screen.getByRole('button', { name: '개념노트 제출' })
    ).toBeDisabled();
  });

  test('T-FRM-22 열 수 없는 날은 오류 한 줄과 함께 틀 표식이 남는다', async () => {
    mocks.programDay.mockRejectedValue(new Error('404'));
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    // 불러오는 중 표시도 role=status 라 먼저 잡힐 수 있다. 오류 문구로 바뀔 때까지 기다린다.
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '이 진행일을 열 수 없어요.'
      )
    );
    expect(screen.getByTestId('p58-work-surface')).toBeInTheDocument();
    expect(screen.getByTestId('p58-material-pane')).toBeInTheDocument();
  });

  test('T-FRM-23 손잡이는 role=separator 이고 방향키 2%씩, 30~60 범위, localStorage 에 남는다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    const splitter = await screen.findByRole('separator', {
      name: '자료·노트 너비 조절',
    });
    expect(splitter).toHaveAttribute('aria-valuenow', '46');
    fireEvent.keyDown(splitter, { key: 'ArrowRight' });
    expect(splitter).toHaveAttribute('aria-valuenow', '48');
    expect(window.localStorage.getItem(SPLIT_KEY)).toBe('48');
    for (let i = 0; i < 12; i += 1)
      fireEvent.keyDown(splitter, { key: 'ArrowRight' });
    expect(splitter).toHaveAttribute('aria-valuenow', '60');
    for (let i = 0; i < 20; i += 1)
      fireEvent.keyDown(splitter, { key: 'ArrowLeft' });
    expect(splitter).toHaveAttribute('aria-valuenow', '30');
  });

  test('T-FRM-24 자료 탭을 누르면 본문이 바뀌고 영상 탭은 준비 중 자리다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    expect(
      await screen.findByText('교재 쪽을 사진으로 올리면 여기서 보면서 써요.')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: '학원 프린트' }));
    expect(
      screen.getByText('학원 프린트를 사진으로 올리면 여기서 보면서 써요.')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: '인강·교무실 영상' }));
    expect(screen.getByTestId('p58-video-placeholder')).toBeVisible();
    expect(screen.getByText('영상은 준비 중이에요.')).toBeVisible();
    expect(
      screen.queryByText('구간 목록은 영상 편집 뒤에 열려요.')
    ).not.toBeInTheDocument();
  });

  test('A149 차시 content_ref 가 영상 파일 주소면 자료 칸에서 바로 재생하고, 주소가 아니면 준비 중으로 둔다', async () => {
    mocks.programDay.mockResolvedValue({ ...OPEN_DAY, videoUnlocked: true });
    mocks.getLearningTarget.mockResolvedValue({
      courseId: 9,
      studyRoomId: 31,
      lessonId: 170,
      lessonTitle: '22일차',
      videoUrl: 'https://cdn.example.com/lesson22.mp4',
    });
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await screen.findByRole('heading', {
      name: '부정적분의 뜻 · 개념노트 1쪽',
    });
    fireEvent.click(screen.getByRole('tab', { name: '인강·교무실 영상' }));
    const player = await screen.findByTestId('p58-video-player');
    expect(player).toHaveAttribute(
      'src',
      'https://cdn.example.com/lesson22.mp4'
    );
    expect(screen.queryByText('영상은 준비 중이에요.')).not.toBeInTheDocument();
  });

  test('T-FRM-25 노트에 붙이기는 표지로 쌓이고 4개까지이며 빼면 사라진다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    const input = await screen.findByLabelText('교재 쪽');
    const add = screen.getByRole('button', { name: '노트에 붙이기' });
    expect(add).toBeDisabled();
    for (const text of ['112쪽', '113쪽', '114쪽', '115쪽']) {
      fireEvent.change(input, { target: { value: text } });
      fireEvent.click(add);
    }
    expect(
      within(screen.getByTestId('p58-note-tags')).getAllByRole('button')
    ).toHaveLength(4);
    fireEvent.change(input, { target: { value: '116쪽' } });
    expect(add).toBeDisabled();
    expect(screen.getByText('붙일 수 있는 자리는 4개까지예요.')).toBeVisible();
    fireEvent.click(
      screen.getAllByRole('button', { name: '빼기' })[0] as HTMLElement
    );
    expect(
      within(screen.getByTestId('p58-note-tags')).getAllByRole('button')
    ).toHaveLength(3);
  });

  test('T-FRM-25 카메라 버튼과 사진 올리기는 같은 파일 입력을 거쳐 자료 칸에 사진이 뜬다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:p58');
    URL.revokeObjectURL = vi.fn();
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    const camera = await screen.findByLabelText('종이 노트 사진 고르기');
    expect(
      screen.getByRole('button', { name: '종이 노트 찍기' })
    ).toBeVisible();
    fireEvent.change(camera, {
      target: { files: [new File(['x'], 'n.png', { type: 'image/png' })] },
    });
    expect(
      await screen.findByAltText('내가 올린 내 교재 사진')
    ).toHaveAttribute('src', 'blob:p58');
  });

  test('TM-7 선생님 자료는 그날 것만 줄로 뜨고 노트에 붙이면 사진 표지가 쌓인다', async () => {
    mocks.teacherItems.current = [
      {
        id: 'teacher-board-4',
        kind: 'image',
        title: '미분계수 판서 사진',
        sub: '11/20 수업 판서 · 김지훈 선생님',
        thumb: 'https://cdn/4.png',
        taughtOn: '2026-11-20',
      },
      {
        id: 'teacher-board-2',
        kind: 'image',
        title: '지난 판서 사진',
        sub: '11/17 수업 판서 · 김지훈 선생님',
        thumb: 'https://cdn/2.png',
        taughtOn: '2026-11-17',
      },
    ];
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await screen.findByRole('heading', { name: /개념노트 1쪽/ });
    await waitFor(() =>
      expect(screen.getAllByTestId('p58-teacher-material-row')).toHaveLength(1)
    );
    fireEvent.click(
      screen.getByRole('button', { name: '미분계수 판서 사진 노트에 붙이기' })
    );
    expect(await screen.findByTestId('p58-note-tag-thumb')).toHaveAttribute(
      'src',
      'https://cdn/4.png'
    );
    expect(
      screen.getByRole('button', { name: '미분계수 판서 사진 노트에 붙이기' })
    ).toBeDisabled();
  });

  test('T-FRM-26 필기가 없으면 제출하지 않고 안내만 한다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    fireEvent.change(await screen.findByLabelText('교재 쪽'), {
      target: { value: '112쪽' },
    });
    fireEvent.click(screen.getByRole('button', { name: '노트에 붙이기' }));
    // 필기가 없으면 제출하지 않는다.
    fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));
    // A153: 이유는 제출 버튼과 같은 줄에 보인다(화면 아래에 숨지 않는다).
    expect(await screen.findByTestId('note-submit-notice')).toHaveTextContent(
      '노트에 선을 먼저 그어 주세요'
    );
    expect(mocks.submitNote).not.toHaveBeenCalled();
  });

  test('T-P58PH-10 새로고침 뒤 제출하면 사진이 함께 가고, 실패하면 남고 성공하면 지운다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:p58');
    URL.revokeObjectURL = vi.fn();
    const KEY = 'p58-day-photos:7:22';
    const count = () => screen.findByTestId('p58-note-photo-count');
    const press = () =>
      fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));
    const first = renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    fireEvent.change(await screen.findByLabelText('종이 노트 사진 고르기'), {
      target: { files: [new File(['x'], 'n.png', { type: 'image/png' })] },
    });
    expect(await count()).toHaveTextContent('1장');
    await waitFor(() => expect(mocks.drafts.has(KEY)).toBe(true));
    first.unmount();

    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    expect(await count()).toHaveTextContent('1장');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '개념노트 제출' })
      ).toBeEnabled()
    );
    mocks.submitNote.mockRejectedValueOnce(new Error('network'));
    press();
    expect(await screen.findByTestId('note-submit-notice')).toBeVisible();
    expect(mocks.submitNote.mock.calls[0]?.[0].photos).toHaveLength(1);
    expect(mocks.drafts.has(KEY)).toBe(true);

    mocks.submitNote.mockResolvedValueOnce(undefined);
    mocks.programDays.mockResolvedValue([]);
    press();
    await waitFor(() => expect(mocks.drafts.has(KEY)).toBe(false));
    expect(mocks.submitNote.mock.calls[1]?.[0].photos).toHaveLength(1);
  });

  const takeNotePhoto = async () => {
    URL.createObjectURL = vi.fn(() => 'blob:p58');
    URL.revokeObjectURL = vi.fn();
    fireEvent.change(await screen.findByLabelText('종이 노트 사진 고르기'), {
      target: { files: [new File(['x'], 'n.png', { type: 'image/png' })] },
    });
    await screen.findByTestId('p58-note-photo-count');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '개념노트 제출' })
      ).toBeEnabled()
    );
  };
  const pressSubmit = () =>
    fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));

  test('T-P58PH-19 낸 날에 찍은 사진은 낼 노트 사진으로 쌓지 않는다', async () => {
    mocks.programDay.mockResolvedValue({
      ...OPEN_DAY,
      submitted: true,
      handwritingImageUrl: 'https://files.test/note.png',
    });
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await screen.findByRole('button', { name: '개념노트 냈어요' });
    fireEvent.change(screen.getByLabelText('종이 노트 사진 고르기'), {
      target: {
        files: [new File(['x'], 'ref.jpg', { type: 'image/jpeg' })],
      },
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect([...mocks.drafts.keys()]).toEqual([]);
    expect(
      screen.queryByRole('button', { name: '이 기기에 쓴 필기 보기' })
    ).toBeNull();
  });

  test('T-P58PH-17 이미 제출된 날이면 서버 저장을 확인하지 못한 사진은 기기에서 지우지 않는다', async () => {
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await takeNotePhoto();
    mocks.submitNote.mockRejectedValueOnce(new DayAlreadySubmittedError());
    mocks.programDay.mockResolvedValue({
      ...OPEN_DAY,
      submitted: true,
      handwritingImageUrl: 'https://files.test/note.png',
    });
    pressSubmit();
    expect(await screen.findByTestId('note-submit-notice')).toHaveTextContent(
      '이미 제출된 날이에요'
    );
    expect(mocks.drafts.has('p58-day-photos:7:22')).toBe(true);
    expect(
      await screen.findByRole('button', { name: '이 기기에 쓴 필기 보기' })
    ).toBeVisible();
  });

  test('T-P58PH-18 보관한 사진을 못 읽은 채 제출하면 먼저 알리고, 다시 눌러야 낸다', async () => {
    mocks.unread.current = true;
    mocks.programDays.mockResolvedValue([]);
    mocks.submitNote.mockResolvedValue(undefined);
    renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
    await takeNotePhoto();
    pressSubmit();
    await waitFor(() =>
      expect(screen.getByTestId('note-submit-notice')).toHaveTextContent(
        '이번 제출에는 들어가지 않아요'
      )
    );
    expect(mocks.submitNote).not.toHaveBeenCalled();
    pressSubmit();
    await waitFor(() => expect(mocks.submitNote).toHaveBeenCalledTimes(1));
  });

  test('formatDayDate 는 날짜를 "11/20 금" 으로 적고 모르면 null 이다', () => {
    expect(formatDayDate('2026-11-20')).toBe('11/20 금');
    expect(formatDayDate(null)).toBeNull();
    expect(formatDayDate('x')).toBeNull();
  });

  describe('접근 검사 앞 사전 로드 (리뷰 MINOR 1, R16-07)', () => {
    const CHALLENGE_DAY = {
      ...OPEN_DAY,
      assignments: [
        {
          type: 'CHALLENGE',
          challengeId: 4311,
          status: 'OPEN',
          title: '문제',
        },
      ],
    };

    test('T-PRE-1 58일 학생이면 문제 상세와 낸 풀이노트 조회를 미리 받는다', async () => {
      const detail = vi
        .spyOn(repository, 'getDetail')
        .mockResolvedValue({ id: 4311 } as never);
      const history = vi
        .spyOn(solutionNoteRepository, 'getHistory')
        .mockResolvedValue({ items: [] } as never);
      mocks.programDay.mockResolvedValue(CHALLENGE_DAY);
      renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
      await waitFor(() => expect(detail).toHaveBeenCalledWith('4311'));
      expect(history).toHaveBeenCalledWith(4311);
    });

    test.each(['FREE', 'ONE'])(
      'T-PRE-2 %s 사용자는 막힘 화면만 보이고 문제 상세·제출 이력을 받지 않는다',
      async (track) => {
        mocks.track.current = track;
        const detail = vi
          .spyOn(repository, 'getDetail')
          .mockResolvedValue({ id: 4311 } as never);
        const history = vi
          .spyOn(solutionNoteRepository, 'getHistory')
          .mockResolvedValue({ items: [] } as never);
        mocks.programDay.mockResolvedValue(CHALLENGE_DAY);
        renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
        await waitFor(() =>
          expect(screen.queryByTestId('mvp-h-slice3-page')).toBeNull()
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(detail).not.toHaveBeenCalled();
        expect(history).not.toHaveBeenCalled();
      }
    );

    test('T-PRE-3 트랙을 아직 모르는 동안에는 받지 않는다', async () => {
      mocks.track.current = undefined;
      const detail = vi
        .spyOn(repository, 'getDetail')
        .mockResolvedValue({ id: 4311 } as never);
      mocks.programDay.mockResolvedValue(CHALLENGE_DAY);
      renderWithProviders(<ProgramDayWorkspace dayNo={22} />);
      await screen.findByTestId('mvp-h-slice3-page');
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(detail).not.toHaveBeenCalled();
    });
  });
});
