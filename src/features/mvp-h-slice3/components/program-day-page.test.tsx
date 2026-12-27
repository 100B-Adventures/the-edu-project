import { savePageStrokes } from '@/shared/components/drawing/model/drawing-storage';
import { InkTooLargeError } from '@/shared/components/drawing/utils/export-image';
import { renderWithProviders } from '@/tests/utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ProgramDayPage, ProgramPathPage } from './library-program-pages';

const mocks = vi.hoisted(() => ({
  programDay: vi.fn(),
  program: vi.fn(),
  programDays: vi.fn(),
  useBufferCoupon: vi.fn(),
  submitProgramDay: vi.fn(),
  getLearningContext: vi.fn(),
  getLearningTarget: vi.fn(),
  getOfficeSummary: vi.fn(),
  memberId: { current: 7 },
  upload: vi.fn(),
}));

// jsdom 에는 IndexedDB 가 없다. 사진 보관은 되는 것으로 둔다(보관 자체는 use-day-note-photos 시험).
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: async () => undefined,
  loadNoteDraft: async () => null,
  clearNoteDraft: async () => true,
}));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: {
    getConsent: () => Promise.resolve({ granted: true }),
    uploadHandwriting: mocks.upload,
  },
}));
vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({
    member: { id: mocks.memberId.current },
    status: 'authenticated',
  }),
}));
vi.mock('@/entities/shell', () => ({
  shellKeys: { track: () => ['shell', 'track'] },
  shellRepository: {
    getOfficeSummary: mocks.getOfficeSummary,
    getTrack: vi.fn().mockResolvedValue({
      track: 'PAID',
      primaryStudyRoomId: null,
      studyRoomCount: 0,
    }),
  },
}));

vi.mock('@/shared/components/drawing/model/drawing-storage', () => ({
  loadPageStrokes: vi.fn().mockResolvedValue([]),
  savePageStrokes: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/shared/components/drawing', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/shared/components/drawing')>();
  return {
    ...actual,
    DrawingCanvas: ({
      onStrokeAdd,
    }: {
      onStrokeAdd: (
        stroke: import('@/shared/components/drawing').Stroke
      ) => void;
    }) => (
      <button
        type="button"
        onClick={() =>
          onStrokeAdd({
            id: 's1',
            pageNumber: 0,
            points: [{ x: 0.1, y: 0.1 }],
            color: '#1d2a52',
            size: 3,
            tool: 'pen',
          })
        }
      >
        필기 한 획
      </button>
    ),
  };
});

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: mocks,
}));

vi.mock('@/features/mvp-h-program/api/program-day-learning.repository', () => ({
  programDayLearningRepository: {
    getLearningContext: mocks.getLearningContext,
    getLearningTarget: mocks.getLearningTarget,
  },
}));

// 일차 화면(ProgramDayWorkspace)이 큰 제목에 쓸 차시 이름을 먼저 한 번 읽는다(getLearningTarget 첫 호출).
// 영상 칸(ProgramLearningActions)의 한 번짜리 실패·지연 응답은 그 다음 호출에 걸어야 한다.
const queueTitleLookup = () =>
  mocks.getLearningTarget.mockResolvedValueOnce({
    courseId: 9,
    studyRoomId: 31,
    lessonId: 170,
    lessonTitle: '17일차 함수 복습',
  });

describe('MVP-H 조각 3 58일 진행일', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.memberId.current = 7;
    mocks.upload.mockResolvedValue({ pngMediaId: 1, strokesDeferred: false });
    // jsdom 은 크기를 0 으로 돌려줘 필기 캔버스가 안 그려진다. 폭만 흉내 낸다.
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
    mocks.programDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'OPEN',
      videoUnlocked: false,
      submitted: false,
      referenceAnchors: [],
      date: '2026-11-22',
      assignments: [
        {
          assignmentKey: 'NOTE:17',
          type: 'NOTE',
          challengeId: null,
          lessonId: null,
          status: 'TODO',
        },
      ],
      done: false,
    });
    mocks.program.mockResolvedValue({
      enrollmentId: 2,
      courseTitle: '58일 오독공',
      status: 'ACTIVE',
      currentDay: 22,
      totalDays: 58,
      bufferCoupons: 1,
      coupons: [{ id: 7, expiresOn: '2026-12-31' }],
    });
    mocks.programDays.mockResolvedValue([
      {
        dayNo: 17,
        title: '17일차',
        status: 'MISSED',
        videoUnlocked: false,
        submitted: false,
        referenceAnchors: [],
        date: '2026-11-17',
        assignments: [],
        done: false,
      },
      {
        dayNo: 23,
        title: '23일차',
        status: 'LOCKED',
        videoUnlocked: false,
        submitted: false,
        referenceAnchors: [],
        date: '2026-11-23',
        assignments: [],
        done: false,
      },
    ]);
    mocks.useBufferCoupon.mockResolvedValue(undefined);
    mocks.getOfficeSummary.mockResolvedValue({ teacherName: '김지훈' });
    mocks.getLearningContext.mockResolvedValue({
      courseId: 9,
      studyRoomId: 31,
    });
    mocks.getLearningTarget.mockResolvedValue({
      courseId: 9,
      studyRoomId: 31,
      lessonId: 170,
      lessonTitle: '17일차 함수 복습',
    });
    mocks.submitProgramDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'SUBMITTED',
      videoUnlocked: true,
      submitted: true,
      referenceAnchors: ['교재 쪽: 42쪽'],
      date: '2026-11-22',
      assignments: [],
      done: false,
      reward: { exp: 10, reason: null },
    });
  });

  test('T-P58-4 제출 전 영상은 잠기고 풀이 제출 뒤 열린다', async () => {
    renderWithProviders(<ProgramDayPage dayNo={17} />);

    fireEvent.click(
      await screen.findByRole('tab', { name: '인강·교무실 영상' })
    );
    expect(screen.getByText('영상은 준비 중이에요.')).toBeVisible();
    expect(screen.getByText('제출 전에는 영상이 잠겨 있어요.')).toBeVisible();
    // T-ELM-PD5 3.1.9 p58-day.html:152 emptyGo: 58일 진행으로 가는 버튼
    expect(screen.getByTestId('p58-video-locked-back')).toHaveAttribute(
      'href',
      '/dashboard/student/program'
    );
    expect(
      screen.getByRole('button', { name: '영상 이어 보기' })
    ).toBeDisabled();

    fireEvent.click(screen.getByRole('tab', { name: '내 교재' }));
    fireEvent.click(screen.getByRole('button', { name: '필기 한 획' }));
    fireEvent.change(screen.getByLabelText('교재 쪽'), {
      target: { value: '42쪽' },
    });
    fireEvent.click(screen.getByRole('button', { name: '노트에 붙이기' }));
    expect(screen.getByRole('button', { name: '▶ 교재 42쪽' })).toBeVisible();
    // 다음 날 영상이 열려 있을 때만 그 날 학습 대상을 묻는다(안 열린 날은 서버가 409).
    mocks.programDays.mockResolvedValue(
      (await mocks.programDays()).map((item: { dayNo: number }) =>
        item.dayNo === 23 ? { ...item, videoUnlocked: true } : item
      )
    );
    fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));

    await waitFor(() =>
      expect(mocks.submitProgramDay).toHaveBeenCalledWith(
        17,
        '손필기 개념노트 · 17일차',
        ['교재 쪽: 42쪽'],
        { pngMediaId: 1, strokesDeferred: false }
      )
    );
    expect(await screen.findByText('+10 EXP')).toBeVisible();
    expect(await screen.findByTestId('p58-next-day')).toHaveTextContent(
      '다음: 17일차 함수 복습'
    );
    expect(mocks.getOfficeSummary).toHaveBeenCalledWith(31);
    expect(mocks.getLearningTarget).toHaveBeenCalledWith(23);
    expect(
      await screen.findByText('김지훈 선생님이 오늘 밤 핀으로 봐 줘요.')
    ).toBeVisible();
    expect(screen.getByRole('link', { name: '이어서 풀기' })).toHaveAttribute(
      'href',
      '/'
    );
  });

  test('T-P58-5 A153 참고 위치를 안 붙여도 선을 그었으면 제출된다(시안 p58-day #sub), 위치는 오늘 학습 제목으로 보낸다', async () => {
    renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(await screen.findByRole('button', { name: '필기 한 획' }));
    fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));

    await waitFor(() =>
      expect(mocks.submitProgramDay).toHaveBeenCalledTimes(1)
    );
    const anchors = mocks.submitProgramDay.mock.calls[0]![2] as string[];
    expect(anchors).toHaveLength(1);
    expect(anchors[0]!.length).toBeGreaterThan(0);
  });

  test('T-P58-3 지나간 날만 버퍼 쿠폰으로 열고 미래 날짜는 잠근다(시안 날 카드: 못 함 → 쿠폰 쓰고 다시 하기)', async () => {
    renderWithProviders(<ProgramPathPage />);

    const missed = await screen.findByRole('button', {
      name: '17일차 17일차 못 함',
    });
    expect(screen.getByTestId('p58-node-17')).toHaveAttribute(
      'data-state',
      'miss'
    );
    fireEvent.click(missed);
    expect(
      screen.getByRole('button', { name: '쿠폰 쓰고 다시 하기' })
    ).toBeEnabled();
    fireEvent.click(
      screen.getByRole('button', { name: '쿠폰 쓰고 다시 하기' })
    );
    await waitFor(() =>
      expect(mocks.useBufferCoupon).toHaveBeenCalledWith(7, '2026-11-17')
    );

    fireEvent.click(screen.getByRole('button', { name: '23일차 23일차' }));
    expect(screen.getByTestId('p58-node-23')).toHaveAttribute(
      'data-state',
      'future'
    );
    expect(
      screen.getByRole('button', { name: '11/23에 열려요' })
    ).toBeDisabled();
  });

  test('T-P58-4 열린 영상 버튼은 실제 코스 차시로 이동한다', async () => {
    mocks.programDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'SUBMITTED',
      videoUnlocked: true,
      submitted: true,
      referenceAnchors: ['교재 쪽: 42쪽'],
      date: '2026-11-22',
      assignments: [
        {
          assignmentKey: 'LESSON:170',
          type: 'LESSON',
          challengeId: null,
          lessonId: 170,
          status: 'TODO',
        },
      ],
      done: false,
    });

    renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(
      await screen.findByRole('tab', { name: '인강·교무실 영상' })
    );

    expect(
      await screen.findByRole('link', { name: '영상 이어 보기' })
    ).toHaveAttribute('href', '/courses/9/learn?lesson=170');
    expect(
      screen.getByRole('link', { name: '과제 제출·피드백 확인' })
    ).toHaveAttribute('href', '/study-rooms/31/homework');
    expect(screen.getByText('오늘 학습 대상 · 17일차 함수 복습')).toBeVisible();
    expect(mocks.getLearningTarget).toHaveBeenCalledWith(17);
  });

  test('E-P58D-1 영상 연결 불러오기 실패에도 과제 링크를 유지하고 재시도한다', async () => {
    queueTitleLookup();
    mocks.getLearningTarget.mockRejectedValueOnce(new Error('network'));
    mocks.programDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'SUBMITTED',
      videoUnlocked: true,
      submitted: true,
      referenceAnchors: ['프린트 번호: A-17'],
      date: '2026-11-22',
      assignments: [
        {
          assignmentKey: 'LESSON:170',
          type: 'LESSON',
          challengeId: null,
          lessonId: 170,
          status: 'TODO',
        },
      ],
      done: false,
    });

    renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(
      await screen.findByRole('tab', { name: '인강·교무실 영상' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '영상 연결을 불러오지 못했어요. 풀이 기록은 저장되어 있어요.'
    );
    expect(
      screen.getByRole('link', { name: '과제 제출·피드백 확인' })
    ).toHaveAttribute('href', '/study-rooms/31/homework');
    expect(
      screen.getByRole('button', { name: '영상 이어 보기' })
    ).toBeDisabled();
    expect(screen.getByText('참고 · 프린트 번호: A-17')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '영상 다시 연결' }));

    await waitFor(() =>
      expect(mocks.getLearningTarget).toHaveBeenCalledTimes(3)
    );
    expect(
      await screen.findByRole('link', { name: '영상 이어 보기' })
    ).toHaveAttribute('href', '/courses/9/learn?lesson=170');
    expect(
      screen.getByRole('link', { name: '과제 제출·피드백 확인' })
    ).toHaveAttribute('href', '/study-rooms/31/homework');
  });

  test('E-P58D-3 연결된 영상이 없는 날은 실패가 아니라 없다고 알린다', async () => {
    queueTitleLookup();
    mocks.getLearningTarget.mockResolvedValueOnce({
      courseId: 9,
      studyRoomId: 31,
      lessonId: null,
      lessonTitle: null,
    });
    mocks.programDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'SUBMITTED',
      videoUnlocked: true,
      submitted: true,
      referenceAnchors: ['프린트 번호: A-17'],
      date: '2026-11-22',
      assignments: [
        {
          assignmentKey: 'LESSON:170',
          type: 'LESSON',
          challengeId: null,
          lessonId: 170,
          status: 'TODO',
        },
      ],
      done: false,
    });

    renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(
      await screen.findByRole('tab', { name: '인강·교무실 영상' })
    );

    expect(
      await screen.findByText('이 날은 준비된 영상이 아직 없어요.')
    ).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: '영상 다시 연결' })).toBeNull();
    expect(
      screen.getByRole('button', { name: '영상 이어 보기' })
    ).toBeDisabled();
    expect(
      screen.getByRole('link', { name: '과제 제출·피드백 확인' })
    ).toHaveAttribute('href', '/study-rooms/31/homework');
  });

  test('E-P58D-2 최초 영상 target network reject에도 승인된 과제 링크를 유지한다', async () => {
    queueTitleLookup();
    mocks.getLearningTarget.mockRejectedValueOnce(new Error('network'));
    mocks.programDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'SUBMITTED',
      videoUnlocked: true,
      submitted: true,
      referenceAnchors: ['프린트 번호: A-17'],
      date: '2026-11-22',
      assignments: [],
      done: false,
    });

    renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(
      await screen.findByRole('tab', { name: '인강·교무실 영상' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '영상 연결을 불러오지 못했어요. 풀이 기록은 저장되어 있어요.'
    );
    expect(
      screen.getByRole('link', { name: '과제 제출·피드백 확인' })
    ).toHaveAttribute('href', '/study-rooms/31/homework');
    expect(
      screen.getByRole('button', { name: '영상 이어 보기' })
    ).toBeDisabled();
  });

  test('E-ROOM-1 영상 target 403이면 승인 context를 폐기하고 과제 링크를 열지 않는다', async () => {
    queueTitleLookup();
    let rejectTarget!: (reason?: unknown) => void;
    mocks.getLearningTarget.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectTarget = reject;
        })
    );
    mocks.programDay.mockResolvedValue({
      dayNo: 17,
      title: '17일차',
      status: 'SUBMITTED',
      videoUnlocked: true,
      submitted: true,
      referenceAnchors: ['프린트 번호: A-17'],
      date: '2026-11-22',
      assignments: [],
      done: false,
    });

    renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(
      await screen.findByRole('tab', { name: '인강·교무실 영상' })
    );

    await waitFor(() =>
      expect(mocks.getLearningTarget).toHaveBeenCalledWith(17)
    );
    expect(
      screen.queryByRole('link', { name: '과제 제출·피드백 확인' })
    ).not.toBeInTheDocument();

    rejectTarget(
      Object.assign(new Error('forbidden'), {
        isAxiosError: true,
        response: { status: 403 },
      })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '스터디룸 접근 권한이 없어요.'
    );
    expect(
      screen.queryByRole('link', { name: '과제 제출·피드백 확인' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '영상 이어 보기' })
    ).toBeDisabled();
  });

  test('F30 화면이 떠 있는 채 계정이 바뀌면 앞 계정의 획을 새 계정 초안에 저장하지 않는다', async () => {
    const view = renderWithProviders(<ProgramDayPage dayNo={17} />);
    fireEvent.click(await screen.findByRole('button', { name: '필기 한 획' }));
    await waitFor(
      () =>
        expect(savePageStrokes).toHaveBeenCalledWith('p58-day:7:17', 0, [
          expect.objectContaining({ id: 's1' }),
        ]),
      { timeout: 3000 }
    );

    mocks.memberId.current = 8;
    view.rerender(<ProgramDayPage dayNo={17} />);
    await screen.findByRole('button', { name: '필기 한 획' });
    await new Promise((resolve) => setTimeout(resolve, 1200));

    const leaked = vi
      .mocked(savePageStrokes)
      .mock.calls.filter(
        ([key, , strokes]) => key === 'p58-day:8:17' && strokes.length > 0
      );
    expect(leaked).toEqual([]);
  });

  const takePhotos = async (count: number) => {
    const input = await screen.findByLabelText('종이 노트 사진 고르기');
    for (let i = 0; i < count; i += 1) {
      fireEvent.change(input, {
        target: {
          files: [new File(['x'], `${i}.jpg`, { type: 'image/jpeg' })],
        },
      });
    }
  };

  test('F30 종이 노트 사진은 6장까지 모두 올리고, 7번째는 알린다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    renderWithProviders(<ProgramDayPage dayNo={17} />);
    await takePhotos(7);
    // 사진은 줄여서 기기에 남긴 뒤 목록에 오른다.
    await waitFor(() =>
      expect(screen.getByTestId('note-submit-notice')).toHaveTextContent(
        '6장까지'
      )
    );
    expect(screen.getByTestId('p58-note-photo-count')).toHaveTextContent(
      '6장이 함께 제출돼요'
    );
    fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
    expect(mocks.upload.mock.calls[0]![0].appendPhotos).toHaveLength(6);
  });

  test('F30 사진을 붙인 제출이 실패해 다시 누르면 올려 둔 그림을 다시 쓴다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    mocks.submitProgramDay.mockRejectedValueOnce(new Error('network'));
    renderWithProviders(<ProgramDayPage dayNo={17} />);
    await takePhotos(1);
    await screen.findByTestId('p58-note-photo-count');
    const press = () =>
      fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));
    press();
    await screen.findByTestId('note-submit-notice');
    press();
    await waitFor(() =>
      expect(mocks.submitProgramDay).toHaveBeenCalledTimes(2)
    );
    expect(mocks.upload).toHaveBeenCalledTimes(1);
  });

  test('F30 그림이 저장 상한을 넘으면 사진을 줄여 달라고 알리고 제출하지 않는다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    mocks.upload.mockRejectedValue(new InkTooLargeError());
    renderWithProviders(<ProgramDayPage dayNo={17} />);
    await takePhotos(1);
    fireEvent.click(screen.getByRole('button', { name: '개념노트 제출' }));
    // 선생님 자료 조회 실패 알림도 role=alert 라 제출 알림을 짚어서 본다.
    expect(await screen.findByTestId('note-submit-notice')).toHaveTextContent(
      '사진을 줄여 주세요'
    );
    expect(mocks.submitProgramDay).not.toHaveBeenCalled();
  });

  test('F30 제출한 날에 다시 들어오면 서버의 제출 그림을 보여 준다', async () => {
    mocks.programDay.mockResolvedValue({
      ...(await mocks.programDay()),
      status: 'SUBMITTED',
      submitted: true,
      handwritingImageUrl: 'https://files.test/note.png',
    });
    renderWithProviders(<ProgramDayPage dayNo={17} />);
    expect(
      await screen.findByRole('img', { name: '제출한 개념노트' })
    ).toHaveAttribute('src', 'https://files.test/note.png');
  });
});

describe('막힘 화면(시안 _shell.js:97, R16-07)', () => {
  test('T-GATE-5 58일 학생이 아니면(무료) 막힘 화면만 보이고 일차 본문은 그리지 않는다', async () => {
    const { shellRepository } = await import('@/entities/shell');
    vi.mocked(shellRepository.getTrack).mockResolvedValue({
      track: 'FREE',
      primaryStudyRoomId: null,
      studyRoomCount: 0,
    });
    // 공용 QueryClient 에 앞 시험의 PAID 가 캐시돼 있어 이 시험만 새 클라이언트를 쓴다.
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProgramDayPage dayNo={17} />
      </QueryClientProvider>
    );
    await waitFor(() => expect(shellRepository.getTrack).toHaveBeenCalled());
    expect(
      await screen.findByText('58일 프로그램 학생 화면이에요')
    ).toBeVisible();
    expect(screen.queryByTestId('mvp-h-slice3-page')).toBeNull();
  });
});
