import { useShellHeadingValue } from '@/features/app-shell/model/shell-heading';
import { LessonPage } from '@/features/teaching-lesson/components/lesson-page';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  push: vi.fn(),
  role: { role: 'ROLE_STUDENT' as string, isLoading: false },
  notesFail: { on: false, refetch: vi.fn() },
  studentNotes: [
    { id: 7, title: '등차수열', taughtAt: '2026-11-20T10:00:00' },
  ] as object[],
}));

vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, put: mocks.put, post: mocks.post } },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/study-rooms/7/lesson',
  useSearchParams: () => new URLSearchParams(),
}));
// 학생 1:1 머리(lesson-student-header)가 로그인한 학생 이름을 세션에서 읽는다.
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: { name: '민서' }, status: 'authenticated' }),
}));
vi.mock('@/shared/hooks/use-role', () => ({ useRole: () => mocks.role }));
vi.mock('@/features/study-notes/hooks', () => ({
  useGetStudentNoteDetail: () => ({ isPending: false, data: { content: '' } }),
  useGetTeacherNoteDetail: () => ({
    isPending: false,
    data: {
      id: 7,
      resolvedContent: {
        content: JSON.stringify({
          type: 'doc',
          content: [
            { type: 'image', attrs: { src: 'https://img.example/a.png' } },
          ],
        }),
      },
      studentInfos: [{ studentId: 9, studentName: '민서', readAt: null }],
    },
  }),
  useGetTeacherNoteMembers: () => ({
    isPending: false,
    data: {
      data: {
        members: [
          {
            studentInfo: {
              id: 9,
              name: '민서',
              email: 'a@b.c',
              role: 'ROLE_STUDENT',
              joinDate: '2026-11-01',
              outDate: null,
              state: 'ACTIVE',
            },
          },
        ],
      },
    },
  }),
  useGetStudentNotesList: () => ({
    isPending: false,
    isError: mocks.notesFail.on,
    refetch: mocks.notesFail.refetch,
    data: mocks.notesFail.on ? undefined : { content: mocks.studentNotes },
  }),
  useGetTeacherNotesList: () => ({
    isPending: false,
    data: {
      content: [{ id: 7, title: '등차수열', taughtAt: '2026-11-20T10:00:00' }],
    },
  }),
}));
vi.mock('@/features/homework/hooks/teacher/useTeacherHomeworkQuries', () => ({
  useGetTeacherHomeworkList: () => ({
    isPending: false,
    data: {
      content: [
        {
          id: 41,
          title: '등차수열 1~12번',
          dday: 2,
          submittedCount: 1,
          totalStudentCount: 2,
        },
      ],
    },
  }),
}));

const LESSON = {
  nextLesson: { at: '2026-11-25T19:00:00', minutes: 60, mode: '대면' },
  weekly: '화 목',
  teacherNote: '오답 먼저',
  myMemo: '질문 적기',
};

describe('시험 항목 S22 1:1 수업 화면', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role.role = 'ROLE_STUDENT';
    mocks.get.mockImplementation((url: string) => {
      if (url.endsWith('/lesson-info')) return Promise.resolve(LESSON);
      if (url.endsWith('/teaching-notes/7/problems')) {
        return Promise.resolve({
          teachingNoteId: 7,
          problems: [
            {
              problemId: 1,
              position: 1,
              challengeId: 4006,
              title: '7. 미분',
              solvedTogether: true,
              memo: null,
            },
          ],
        });
      }
      return Promise.reject(new Error(`unmocked ${url}`));
    });
  });

  it('FUP-TITLE 학생 수업 화면의 제목은 수업 이름이다', async () => {
    const before = mocks.get.getMockImplementation()!;
    mocks.get.mockImplementation((url: string) =>
      url.endsWith('/student/study-rooms/4')
        ? Promise.resolve({ data: { id: 4, name: '고2 대수 화목반' } })
        : before(url)
    );
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: '고2 대수 화목반' })
    ).toBeInTheDocument();
  });

  it('D4 수업노트가 없는 학생에게 시안 글과 질문 남기기를 보인다', async () => {
    const before = mocks.studentNotes;
    mocks.studentNotes = [];
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(
      await screen.findByText('아직 올라온 수업노트가 없어요')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        '선생님이 올리면 여기서 풀어요. 먼저 막힌 문제를 물어볼 수 있어요.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '질문 남기기' })).toHaveAttribute(
      'href',
      '/study-rooms/4/qna/new'
    );
    mocks.studentNotes = before;
  });

  it('항목7 노트 조회가 실패하면 없다고 하지 않고 다시 시도를 준다', async () => {
    mocks.notesFail.on = true;
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(
      await screen.findByText('수업노트를 불러오지 못했어요')
    ).toBeInTheDocument();
    expect(screen.queryByText('아직 올라온 수업노트가 없어요')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(mocks.notesFail.refetch).toHaveBeenCalled();
    mocks.notesFail.on = false;
  });

  it('항목6 다른 수업으로 옮기면 상단 바 이름을 받는 동안 자리를 잡고 새 이름만 보인다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    const before = mocks.get.getMockImplementation()!;
    let answer: (value: unknown) => void = () => {};
    mocks.get.mockImplementation((url: string) =>
      url.endsWith('/student/study-rooms/4')
        ? Promise.resolve({ data: { id: 4, name: '고2 대수 화목반' } })
        : url.endsWith('/student/study-rooms/5')
          ? new Promise((resolve) => {
              answer = resolve;
            })
          : before(url)
    );
    const Bar = () => {
      const heading = useShellHeadingValue();
      return <p data-testid="bar">{heading?.title ?? '받는 중'}</p>;
    };
    const Both = ({ id }: { id: number }) => (
      <>
        <Bar />
        <LessonPage studyRoomId={id} />
      </>
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const view = render(<Both id={4} />, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() =>
      expect(screen.getByTestId('bar')).toHaveTextContent('고2 대수 화목반')
    );
    view.rerender(<Both id={5} />);
    expect(screen.getByTestId('bar')).toHaveTextContent('받는 중');
    // 받는 중에는 본문에 '스터디룸' 머리를 그렸다 지우지 않는다.
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    answer({ data: { id: 5, name: '고1 공통수학' } });
    await waitFor(() =>
      expect(screen.getByTestId('bar')).toHaveTextContent('고1 공통수학')
    );
    vi.unstubAllEnvs();
  });

  it('D5 앱 틀에서는 수업 이름과 선생님을 상단 바에 올리고 본문에는 겹치지 않는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    const before = mocks.get.getMockImplementation()!;
    mocks.get.mockImplementation((url: string) =>
      url.endsWith('/student/study-rooms/4')
        ? Promise.resolve({ data: { id: 4, name: '고2 대수 화목반' } })
        : url.endsWith('/common/study-rooms/4/office-summary')
          ? Promise.resolve({
              status: 200,
              message: 'ok',
              data: {
                roomName: '고2 대수 화목반',
                teacherName: '김도윤',
                memberCounts: { teacher: 1, student: 1 },
                noteCount: 1,
                lectureCount: 0,
              },
            })
          : before(url)
    );
    const Bar = () => {
      const heading = useShellHeadingValue();
      return (
        <p data-testid="bar">
          {heading?.title}|{heading?.sub}
        </p>
      );
    };
    renderWithQuery(
      <>
        <Bar />
        <LessonPage studyRoomId={4} />
      </>
    );
    await waitFor(() =>
      expect(screen.getByTestId('bar')).toHaveTextContent(
        /고2 대수 화목반\|.+선생님/
      )
    );
    expect(
      screen.queryByRole('heading', { level: 1, name: '고2 대수 화목반' })
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('lesson-head-teacher')).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('S22-1 학생은 수업 정보와 수업노트에 붙은 문제를 같이 푼 문제로 본다', async () => {
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(await screen.findByText(/수 19:00/)).toBeInTheDocument();
    expect(screen.getByTestId('lesson-head-student')).toHaveTextContent('민서');
    expect(await screen.findAllByTestId('lesson-problem-card')).toHaveLength(1);
    // 시안 t-lesson.html .pq3: 1024 미만은 옆으로 밀어 넘기는 한 줄
    expect(screen.getByTestId('lesson-problem-list').className).toContain(
      'overflow-x-auto'
    );
    expect(screen.getByText('7. 미분')).toBeInTheDocument();
    // 선생님 한마디는 수업 줄 안(수업에서 한 말)과 오른쪽 칸(선생님 한마디) 두 곳에 보인다
    expect(screen.getAllByText('오답 먼저')).toHaveLength(2);
    expect(screen.getByTestId('lesson-teacher-comment')).toHaveTextContent(
      '오답 먼저'
    );
  });

  it('S22-2 같이 푼 문제 카드의 풀이노트 쓰기는 그 문제 풀이 화면으로 가는 링크다', async () => {
    renderWithQuery(<LessonPage studyRoomId={4} />);
    const link = await screen.findByRole('link', { name: /풀이노트 쓰기/ });
    expect(link).toHaveAttribute('href', '/open-challenge/4006');
  });

  it('S22-2b 학생 화면은 세로 날짜 타임라인·다음 수업 D-n·이번 주 과제 칸을 갖고, 시안에 없는 "선생님께 질문" 폼은 없다(DD-12)', async () => {
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(await screen.findByTestId('lesson-day-row')).toHaveTextContent(
      '11/20'
    );
    await waitFor(() =>
      expect(screen.getByTestId('lesson-next')).toHaveTextContent(
        /D-|오늘|미정/
      )
    );
    expect(screen.getByTestId('lesson-homework')).toBeInTheDocument();
    expect(screen.queryByTestId('lesson-weekly-send')).toBeNull();
    expect(screen.getByText('내 개념노트에 반영')).toBeInTheDocument();
  });

  it('S22-3 내 메모 저장은 lesson-info/memo 로 PUT 한다', async () => {
    const user = userEvent.setup();
    mocks.put.mockResolvedValue({});
    renderWithQuery(<LessonPage studyRoomId={4} />);
    await screen.findByText(/수 19:00/);
    // 입력칸은 '적기'·'고치기'를 눌러야 열린다(시안 t-lesson.html .memo2 글 카드).
    expect(screen.queryByTestId('lesson-memo-save')).toBeNull();
    await user.click(screen.getByTestId('lesson-memo-edit'));
    await user.click(screen.getByTestId('lesson-memo-save'));
    await waitFor(() => expect(mocks.put).toHaveBeenCalled());
    expect(mocks.put.mock.calls[0]![0]).toBe(
      '/student/study-rooms/4/lesson-info/memo'
    );
  });

  it('S22-4 선생님은 수업 정보를 저장하면 teacher lesson-info 로 PUT 한다', async () => {
    const user = userEvent.setup();
    mocks.role.role = 'ROLE_TEACHER';
    mocks.put.mockResolvedValue({});
    renderWithQuery(<LessonPage studyRoomId={4} />);
    // 선생님 읽기 API 로 저장해 둔 값이 입력칸에 미리 채워진다.
    await waitFor(() =>
      expect(screen.getByLabelText('정기 수업')).toHaveValue('화 목')
    );
    expect(screen.getByLabelText('선생님 한마디')).toHaveValue('오답 먼저');
    await user.click(screen.getByTestId('lesson-info-save'));
    await waitFor(() => expect(mocks.put).toHaveBeenCalled());
    expect(mocks.put.mock.calls[0]![0]).toBe(
      '/teacher/study-rooms/4/lesson-info'
    );
    expect(mocks.put.mock.calls[0]![1]).toMatchObject({
      weeklyRule: '화 목',
      teacherNote: '오답 먼저',
    });
    // 선생님은 teacher 읽기 API 를 쓴다. 학생용 lesson-info GET 을 부르면 403 이다(스모크에서 발견).
    expect(
      mocks.get.mock.calls.some(
        (call) => call[0] === '/teacher/study-rooms/4/lesson-info'
      )
    ).toBe(true);
    expect(
      mocks.get.mock.calls.some((call) => String(call[0]).includes('/student/'))
    ).toBe(false);
  });

  it('S22-5 선생님이 같이 푼 문제 번호를 넣으면 teaching-notes problems 로 POST 한다', async () => {
    const user = userEvent.setup();
    mocks.role.role = 'ROLE_TEACHER';
    mocks.post.mockResolvedValue({
      problemId: 1,
      position: 1,
      autoRegistered: { studentCount: 2, pending: false },
    });
    renderWithQuery(<LessonPage studyRoomId={4} />);
    await user.click(await screen.findByTestId('lesson-attach-pick'));
    await user.type(await screen.findByLabelText('문제 번호'), '11');
    await user.click(screen.getByTestId('lesson-attach-submit'));
    await waitFor(() => expect(mocks.post).toHaveBeenCalled());
    expect(mocks.post.mock.calls[0]![0]).toBe(
      '/teacher/teaching-notes/7/problems'
    );
    expect(mocks.post.mock.calls[0]![1]).toMatchObject({
      challengeId: 11,
      solvedTogether: true,
    });
  });

  it('S22-6 선생님 화면은 학생 탭, 판서 사진, 같이 푼 문제 카드, 힌트, 업로드 링크를 보인다', async () => {
    mocks.role.role = 'ROLE_TEACHER';
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(
      await screen.findByRole('heading', { name: '민서 · 1:1 수업' })
    ).toBeInTheDocument();
    const tabs = await screen.findByTestId('lesson-student-tabs');
    expect(tabs).toHaveTextContent('민서');
    // 대조표 LS11: 학생 칩은 화면을 옮기지 않고 그 자리에서 바꾼다(링크가 아니라 버튼).
    expect(tabs.querySelector('a')).toBeNull();
    expect(tabs.querySelector('button')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(await screen.findByAltText('판서 사진')).toBeInTheDocument();
    expect(await screen.findByTestId('lesson-problem-card')).toHaveTextContent(
      '풀이노트 쓰기'
    );
    expect(screen.getByTestId('lesson-problem-card')).toHaveTextContent(
      '문제 이미지가 없어요'
    );
    expect(screen.getByTestId('lesson-concept-note')).toHaveTextContent(
      '연결할 개념노트 정보가 없어요'
    );
    expect(screen.getByTestId('lesson-homeworks')).toHaveTextContent(
      '등차수열 1~12번'
    );
    expect(
      screen.getByRole('heading', { name: '참고 영상' })
    ).toBeInTheDocument();
    expect(await screen.findByTestId('lesson-hint')).toHaveTextContent(
      '오답 먼저'
    );
    expect(screen.getByTestId('lesson-add-photo')).toHaveAttribute(
      'href',
      '/study-rooms/4/note/7/edit'
    );
    // 판서 사진 올리기는 링크가 아니라 파일 선택 버튼이다(시안 t-lesson.html:171).
    expect(screen.getByTestId('lesson-upload-photo').tagName).toBe('BUTTON');
    expect(screen.getByTestId('lesson-photo-input')).toHaveAttribute(
      'type',
      'file'
    );
  });

  it('S22-6b 선생님이 사진을 고르면 presign → R2 PUT → 수업노트 생성 순서로 보낸다', async () => {
    const user = userEvent.setup();
    mocks.role.role = 'ROLE_TEACHER';
    mocks.post.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/common/media/presign-batch'
          ? {
              data: {
                mediaAssetList: [
                  {
                    mediaId: 'm-1',
                    uploadUrl: 'https://r2.example/put',
                    headers: {},
                  },
                ],
              },
            }
          : {}
      )
    );
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    renderWithQuery(<LessonPage studyRoomId={4} />);
    const input = await screen.findByTestId('lesson-photo-input');
    await user.upload(
      input,
      new File(['x'], 'board.png', { type: 'image/png' })
    );
    await waitFor(() =>
      expect(mocks.post.mock.calls.map((call) => call[0])).toEqual([
        '/common/media/presign-batch',
        '/teacher/teaching-notes',
      ])
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://r2.example/put',
      expect.objectContaining({ method: 'PUT' })
    );
    expect(mocks.post.mock.calls[1]![1]).toMatchObject({
      studyRoomId: 4,
      mediaIds: ['m-1'],
    });
    vi.unstubAllGlobals();
  });

  it('S22-6c 거절: 사진 올리기에 실패하면 수업노트를 만들지 않는다', async () => {
    const user = userEvent.setup();
    mocks.role.role = 'ROLE_TEACHER';
    mocks.post.mockResolvedValue({
      data: {
        mediaAssetList: [
          { mediaId: 'm-1', uploadUrl: 'https://r2.example/put', headers: {} },
        ],
      },
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    renderWithQuery(<LessonPage studyRoomId={4} />);
    await user.upload(
      await screen.findByTestId('lesson-photo-input'),
      new File(['x'], 'board.png', { type: 'image/png' })
    );
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(mocks.post.mock.calls[0]![0]).toBe('/common/media/presign-batch');
    vi.unstubAllGlobals();
  });

  it.each([['ROLE_PARENT'], ['ROLE_ADMIN'], [undefined as unknown as string]])(
    'S22-9 거절: 역할이 %s 이면 학생 화면으로 넘기지 않고 안내만 보이며 학생 API 를 부르지 않는다 (교차 리뷰 P2-3)',
    async (role) => {
      mocks.role.role = role;
      renderWithQuery(<LessonPage studyRoomId={4} />);
      expect(
        await screen.findByText('이 화면은 선생님과 학생만 볼 수 있어요')
      ).toBeInTheDocument();
      expect(mocks.get).not.toHaveBeenCalled();
    }
  );
});
