import { TeacherRoomsEmpty } from '@/features/dashboard/components/teacher/teacher-rooms-empty';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InviteParamOpener } from './invite-param-opener';
import { LessonInviteRow } from './lesson-invite-row';
import { StudentInviteDialog } from './student-invite-dialog';
import { useStudentInvite } from './use-student-invite';

const server = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));
const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  search: '',
}));
const toasts = vi.hoisted(() => vi.fn());

vi.mock('@/shared/api', () => ({
  api: { private: server, public: server, bff: {} },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => '/dashboard/teacher',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toasts,
}));
vi.mock('@/features/dashboard/hooks/use-update-onboarding', () => ({
  useUpdateTeacherOnboarding: () => ({ sendOnboarding: vi.fn() }),
}));

const ROOMS = [
  { id: 11, name: '고2 대수 화목반' },
  { id: 12, name: '고2 미적분 토요반' },
];
const ok = (data: unknown) => ({ status: 200, message: 'ok', data });
const item = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  email: `student${id}@example.com`,
  sentAt: '2027-01-01T20:13:00',
  expiresAt: '2027-01-15T20:13:00',
  status: 'WAITING',
  studentName: null,
  ...over,
});
const fail = (status: number, code: string) => ({
  isAxiosError: true,
  response: { status, data: { code, message: '서버 글' } },
});

let rooms = ROOMS;
let requests: ReturnType<typeof item>[] = [];
let link = { enabled: true, token: 'sample-7f3k' as string | null };
let listFails = false;

beforeEach(() => {
  rooms = ROOMS;
  requests = [];
  link = { enabled: true, token: 'sample-7f3k' };
  listFails = false;
  nav.search = '';
  server.get.mockImplementation(async (url: string) => {
    if (url === '/teacher/study-rooms') return ok(rooms);
    if (url.endsWith('/invitation')) return ok(link);
    if (url.endsWith('/join-requests')) {
      if (listFails) throw fail(500, 'X');
      return ok({ items: requests });
    }
    throw new Error(url);
  });
  server.put.mockImplementation(async (_: string, body: { enabled: boolean }) =>
    ok({
      enabled: body.enabled,
      token: body.enabled ? 'sample-7f3k' : null,
    })
  );
  server.post.mockImplementation(async (_: string, body: { email: string }) => {
    const created = item(99, { email: body.email });
    requests = [created, ...requests];
    return ok(created);
  });
  server.delete.mockImplementation(async (url: string) => {
    const id = Number(url.split('/').pop());
    requests = requests.filter((row) => row.id !== id);
    return ok(null);
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const wrap = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>
  );

const open = async (initialStudyRoomId?: number) => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  wrap(
    <StudentInviteDialog
      initialStudyRoomId={initialStudyRoomId}
      onClose={onClose}
    />
  );
  return { user, onClose };
};
const emailBox = () =>
  screen.findByRole('textbox', { name: '이메일로 요청 보내기' });
const send = async (
  user: ReturnType<typeof userEvent.setup>,
  value: string
) => {
  const box = await emailBox();
  await user.clear(box);
  await user.type(box, value);
  await user.click(screen.getByRole('button', { name: '요청 보내기' }));
};

describe('학생 초대 창', () => {
  it('STI-1 첫 수업이 골라지고, 바꾸면 그 수업의 링크와 목록을 부른다', async () => {
    const { user } = await open();
    const select = await screen.findByRole('combobox', {
      name: '어느 수업에 초대할까요?',
    });
    expect(select).toHaveValue('11');
    expect(select).toHaveAttribute('data-clarity-mask', 'true');
    await user.selectOptions(select, '12');
    await waitFor(() =>
      expect(server.get).toHaveBeenCalledWith(
        '/teacher/study-rooms/12/join-requests',
        { ownNotice: true }
      )
    );
    expect(server.get).toHaveBeenCalledWith(
      '/teacher/study-rooms/12/invitation',
      { ownNotice: true }
    );
    expect(
      await screen.findByText('아직 보낸 요청이 없어요')
    ).toBeInTheDocument();
  });

  it('STI-1 링크 복사와 코드 복사', async () => {
    const { user } = await open();
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: write },
    });
    await user.click(await screen.findByRole('button', { name: '링크 복사' }));
    expect(write).toHaveBeenCalledWith(
      `${window.location.origin}/invite?token=sample-7f3k`
    );
    await user.click(screen.getByRole('button', { name: '코드 복사' }));
    expect(write).toHaveBeenLastCalledWith('sample-7f3k');
    expect(toasts).toHaveBeenCalledWith(
      '링크를 복사했어요. 학생에게 보내 주세요',
      expect.anything()
    );
  });

  it('A381 복사가 거부되면 전체 주소를 보인다', async () => {
    const { user } = await open();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    await user.click(await screen.findByRole('button', { name: '링크 복사' }));
    expect(
      await screen.findByText(
        `${window.location.origin}/invite?token=sample-7f3k`
      )
    ).toBeInTheDocument();
    expect(toasts).toHaveBeenCalledWith(
      '복사하지 못했어요. 글자를 길게 눌러 복사해 주세요',
      expect.anything()
    );
  });

  it('STI-2 링크를 끄면 안내와 "링크 켜기"만 남고 다시 켤 수 있다', async () => {
    const { user } = await open();
    await user.click(
      await screen.findByRole('switch', { name: '초대 링크 켜기' })
    );
    expect(server.put).toHaveBeenCalledWith(
      '/teacher/study-rooms/11/invitation',
      { enabled: false },
      { ownNotice: true }
    );
    expect(
      await screen.findByText(
        '링크가 꺼져 있어요. 전에 보낸 링크로도 들어올 수 없어요.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '링크 복사' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '링크 켜기' }));
    expect(
      await screen.findByRole('button', { name: '링크 복사' })
    ).toBeInTheDocument();
  });

  it('C1·C2 요청은 계약의 경로와 본문으로 나가고, 같은 문구와 같은 줄 모양으로 보인다(연결됨 표시 없음)', async () => {
    const { user } = await open();
    await send(user, '  Nobody@Example.com ');
    expect(server.post).toHaveBeenCalledWith(
      '/teacher/study-rooms/11/join-requests',
      { email: 'nobody@example.com' },
      { ownNotice: true }
    );
    expect(await screen.findByText('요청을 보냈어요.')).toBeInTheDocument();
    expect(await screen.findByText('nobody@example.com')).toBeInTheDocument();
    expect(screen.getByText('답 기다리는 중')).toBeInTheDocument();
    expect(screen.queryByText('연결됨')).not.toBeInTheDocument();
    expect(await emailBox()).toHaveValue('');
  });

  it('C7 형식이 틀린 이메일은 보내지 않고 안내한다', async () => {
    const { user } = await open();
    await send(user, 'seoyeon@');
    expect(
      screen.getByText('이메일이 맞지 않아요. 예: name@example.com')
    ).toBeInTheDocument();
    expect(server.post).not.toHaveBeenCalled();
    expect(await emailBox()).toHaveValue('seoyeon@');
  });

  it.each([
    [
      'C7 지금 학생',
      409,
      'JOIN_REQUEST_ALREADY_STUDENT',
      '이미 이 수업에 있는 학생이에요',
    ],
    [
      'C7 종료한 학생',
      409,
      'JOIN_REQUEST_ENDED_STUDENT',
      '이 수업을 마친 학생이에요. 학생 현황에서 다시 시작하세요',
    ],
    [
      '이미 보낸 이메일',
      409,
      'JOIN_REQUEST_ALREADY_PENDING',
      '이미 요청을 보낸 이메일이에요. 학생이 수락하기를 기다리고 있어요',
    ],
    [
      'C6 1분 6번째',
      429,
      'JOIN_REQUEST_MINUTE_LIMIT',
      '요청은 1분에 5건까지 보낼 수 있어요. 잠시 뒤에 보내거나 위 링크를 보내 주세요',
    ],
    [
      'C6 24시간 21번째',
      429,
      'JOIN_REQUEST_DAY_LIMIT',
      '요청은 24시간에 20건까지 보낼 수 있어요. 지금은 위 링크를 보내 주세요',
    ],
    [
      'C33 같은 이메일 4번째',
      429,
      'JOIN_REQUEST_EMAIL_DAY_LIMIT',
      '이 이메일에는 24시간에 3번까지 보낼 수 있어요. 지금은 위 링크를 보내 주세요',
    ],
    [
      'C37 모집 마감',
      409,
      'STUDY_ROOM_CLOSED',
      '지금은 학생을 받지 않는 수업이에요. 모집을 다시 열면 보낼 수 있어요',
    ],
    [
      '서버 멈춤',
      503,
      'JOIN_REQUEST_UNAVAILABLE',
      '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
    ],
  ])(
    '%s: 정해진 안내가 나오고 적은 이메일은 남는다',
    async (_, status, code, message) => {
      server.post.mockRejectedValueOnce(fail(status, code));
      const { user } = await open();
      await send(user, 'name@example.com');
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(await emailBox()).toHaveValue('name@example.com');
      expect(screen.queryByText('요청을 보냈어요.')).not.toBeInTheDocument();
      expect(screen.getByText('아직 보낸 요청이 없어요')).toBeInTheDocument();
    }
  );

  it('전송 실패(응답 없음)는 연결 확인을 안내하고 이메일을 남긴다', async () => {
    server.post.mockRejectedValueOnce({ isAxiosError: true });
    const { user } = await open();
    await send(user, 'name@example.com');
    expect(
      await screen.findByText(
        '요청을 보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요'
      )
    ).toBeInTheDocument();
    expect(await emailBox()).toHaveValue('name@example.com');
  });

  it('C37 모집을 다시 연 뒤 같은 창에서 다시 누르면 보내지고 안내가 사라진다', async () => {
    server.post.mockRejectedValueOnce(fail(409, 'STUDY_ROOM_CLOSED'));
    const { user } = await open();
    await send(user, 'name@example.com');
    await screen.findByText(/지금은 학생을 받지 않는 수업이에요/);
    await user.click(screen.getByRole('button', { name: '요청 보내기' }));
    expect(await screen.findByText('요청을 보냈어요.')).toBeInTheDocument();
    expect(
      screen.queryByText(/지금은 학생을 받지 않는 수업이에요/)
    ).not.toBeInTheDocument();
  });

  it('C7 마친 학생이면 "학생 현황 열기"가 그 수업의 구성원 화면으로 간다', async () => {
    server.post.mockRejectedValueOnce(fail(409, 'JOIN_REQUEST_ENDED_STUDENT'));
    const { user } = await open(12);
    await send(user, 'ended@example.com');
    expect(
      await screen.findByRole('link', { name: '학생 현황 열기' })
    ).toHaveAttribute('href', '/study-rooms/12/member');
  });

  it('보내는 중에는 단추가 잠기고 두 번 보내지 않는다', async () => {
    server.post.mockImplementationOnce(() => new Promise(() => {}));
    const { user } = await open();
    await send(user, 'name@example.com');
    const button = await screen.findByRole('button', { name: /보내는 중/ });
    expect(button).toBeDisabled();
    await user.type(await emailBox(), '{Enter}');
    expect(server.post).toHaveBeenCalledTimes(1);
  });

  it('C3 화면 몫: 있는 이메일과 없는 이메일은 같은 요청 하나만 보낸다(사전 조회 없음)', async () => {
    const { user } = await open();
    await screen.findByText('아직 보낸 요청이 없어요');
    server.get.mockClear();
    await send(user, 'name@example.com');
    await screen.findByText('요청을 보냈어요.');
    const urls = server.get.mock.calls.map(([url]) => url);
    expect(urls.every((url) => !String(url).includes('example.com'))).toBe(
      true
    );
    expect(urls.every((url) => !String(url).includes('search'))).toBe(true);
    expect(server.post).toHaveBeenCalledTimes(1);
  });

  it('보낸 요청의 상태 네 가지: 지난 요청은 이메일이 없고, 취소는 대기·자리 없음에만 있다', async () => {
    requests = [
      item(1),
      item(2, { status: 'CONNECTED', email: null, studentName: '이준호' }),
      item(3, { status: 'NOT_CONNECTED', email: null }),
      item(4, { status: 'ROOM_FULL' }),
    ];
    await open();
    expect(await screen.findByText('이준호 학생')).toBeInTheDocument();
    expect(screen.getByText('지난 요청')).toBeInTheDocument();
    expect(screen.getByText('연결되지 않았어요')).toBeInTheDocument();
    expect(
      screen.getByText('자리가 없어 연결하지 못했어요')
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /요청 취소/ })).toHaveLength(
      2
    );
    expect(screen.getByText('4건')).toBeInTheDocument();
  });

  it('STI-5 취소는 확인 창 없이 계약 경로로 지우고 줄이 빠진다', async () => {
    requests = [item(1)];
    const { user } = await open();
    await user.click(
      await screen.findByRole('button', {
        name: 'student1@example.com 요청 취소',
      })
    );
    expect(server.delete).toHaveBeenCalledWith(
      '/teacher/study-rooms/11/join-requests/1',
      { ownNotice: true }
    );
    expect(
      await screen.findByText('아직 보낸 요청이 없어요')
    ).toBeInTheDocument();
    expect(toasts).toHaveBeenCalledWith('요청을 취소했어요', expect.anything());
  });

  it('STI-17 5건 뒤는 "N건 더 보기"로 모두 보인다', async () => {
    requests = Array.from({ length: 14 }, (_, index) => item(index + 1));
    const { user } = await open();
    expect(await screen.findAllByRole('listitem')).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: '9건 더 보기' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(14);
  });

  it('STI-17 목록을 못 불러오면 "다시 불러오기"로 다시 읽는다', async () => {
    listFails = true;
    requests = [item(1)];
    const { user } = await open();
    expect(
      await screen.findByText('보낸 요청을 불러오지 못했어요.')
    ).toBeInTheDocument();
    listFails = false;
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(await screen.findByText('답 기다리는 중')).toBeInTheDocument();
  });

  it('불러오는 중에는 자리 표시를 보인다', async () => {
    server.get.mockImplementation(() => new Promise(() => {}));
    await open();
    expect(
      screen.getByRole('status', { name: '불러오는 중' })
    ).toBeInTheDocument();
  });

  it('STI-12 수업이 없으면 "첫 수업 만들기"만 있고 누르면 창을 닫고 수업 만들기 화면으로 간다', async () => {
    rooms = [];
    const { user, onClose } = await open();
    expect(
      await screen.findByText('수업을 먼저 만들면 학생을 초대할 수 있어요')
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '첫 수업 만들기' }));
    expect(onClose).toHaveBeenCalled();
    expect(nav.push).toHaveBeenCalledWith('/study-rooms/new');
  });

  it('A389 닫기와 Esc 로 닫히고 열었던 단추로 돌아간다', async () => {
    const Entry = () => {
      const { openInvite, inviteDialog } = useStudentInvite();
      return (
        <>
          <button
            type="button"
            onClick={() => openInvite()}
          >
            입구
          </button>
          {inviteDialog}
        </>
      );
    };
    const user = userEvent.setup();
    wrap(<Entry />);
    const opener = screen.getByRole('button', { name: '입구' });
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(opener).toHaveFocus());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(opener);
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });
});

describe('inviteStudyRoomId 로 들어오기', () => {
  it('내 수업이면 그 수업으로 열고 주소에서 값을 지운다', async () => {
    nav.search = 'inviteStudyRoomId=12';
    const onOpen = vi.fn();
    wrap(<InviteParamOpener onOpen={onOpen} />);
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(12));
    expect(nav.replace).toHaveBeenCalledWith('/dashboard/teacher', {
      scroll: false,
    });
  });

  it.each(['999', 'abc', '0', '-11', '11.5', ''])(
    '내 수업이 아니거나 양의 정수가 아니면(%s) 열지 않는다',
    async (value) => {
      nav.search = `inviteStudyRoomId=${value}`;
      const onOpen = vi.fn();
      wrap(<InviteParamOpener onOpen={onOpen} />);
      await waitFor(() => expect(nav.replace).toHaveBeenCalled());
      expect(onOpen).not.toHaveBeenCalled();
    }
  );

  it('값이 없으면 아무것도 부르지 않는다', () => {
    wrap(<InviteParamOpener onOpen={vi.fn()} />);
    expect(server.get).not.toHaveBeenCalled();
  });
});

describe('입구', () => {
  it('수업 화면의 학생 줄: 인원과 이름을 보이고 "학생 초대"가 그 수업의 창을 연다', async () => {
    const base = server.get.getMockImplementation()!;
    server.get.mockImplementation(async (url: string) =>
      url === '/teacher/study-rooms/12'
        ? ok({
            ...ROOMS[1],
            teacherId: 1,
            description: '',
            visibility: 'PRIVATE',
            numberOfTeachingNote: 0,
            studentNames: ['이준호', '박서연'],
            teacherName: '김선생',
            modality: 'ONLINE',
            classForm: 'ONE_TO_MANY',
            subjectType: 'MATH',
            schoolInfo: { schoolLevel: 'HIGH', grade: 2 },
            numberOfQuestion: 0,
            enrollmentStatus: 'OPERATING',
          })
        : base(url)
    );
    const user = userEvent.setup();
    wrap(<LessonInviteRow studyRoomId={12} />);
    expect(await screen.findByText('이준호, 박서연')).toBeInTheDocument();
    expect(screen.getByText('학생 2명')).toBeInTheDocument();
    expect(masked(screen.getByText('이준호, 박서연'))).not.toBeNull();
    await user.click(screen.getByRole('button', { name: '학생 초대' }));
    expect(
      await screen.findByRole('combobox', {
        name: '어느 수업에 초대할까요?',
      })
    ).toHaveValue('12');
  });

  it('수업이 없는 학생 현황(셸): "첫 수업 만들기"와 "학생 초대" 두 단추', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    const onInvite = vi.fn();
    const user = userEvent.setup();
    wrap(<TeacherRoomsEmpty onInvite={onInvite} />);
    expect(screen.getByText('아직 학생이 없어요')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '첫 수업 만들기' })
    ).toHaveAttribute('href', '/study-rooms/new');
    await user.click(screen.getByRole('button', { name: '학생 초대' }));
    expect(onInvite).toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});

describe('첫 수업 만들기: 어느 입구에서 열어도 수업 만들기 화면', () => {
  it.each([
    ['학생 현황', undefined],
    ['수업 화면', 11],
    ['수업 관리', 12],
  ])('%s 입구의 창은 /study-rooms/new 로 보낸다', async (_, roomId) => {
    rooms = [];
    const { user } = await open(roomId);
    await user.click(
      await screen.findByRole('button', { name: '첫 수업 만들기' })
    );
    expect(nav.push).toHaveBeenCalledWith('/study-rooms/new');
  });
});

const masked = (node: Element) => node.closest('[data-clarity-mask="true"]');

describe('세션 녹화 가림(data-clarity-mask)', () => {
  it('B1 초대 링크, 코드, 복사 실패 때 전체 주소, 이메일 칸을 가린다', async () => {
    const { user } = await open();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    await user.click(await screen.findByRole('button', { name: '링크 복사' }));
    const full = await screen.findByText(
      `${window.location.origin}/invite?token=sample-7f3k`
    );
    const short = screen.getByText(
      `${window.location.host}/invite?token=sample-7f3k`
    );
    for (const node of [
      full,
      short,
      screen.getByText('sample-7f3k'),
      await emailBox(),
    ]) {
      expect(masked(node)).not.toBeNull();
    }
  });

  it('B1 보낸 요청의 이메일과 학생 이름을 가린다', async () => {
    requests = [
      item(1),
      item(2, { status: 'CONNECTED', email: null, studentName: '이준호' }),
    ];
    await open();
    expect(
      masked(await screen.findByText('student1@example.com'))
    ).not.toBeNull();
    expect(masked(screen.getByText('이준호 학생'))).not.toBeNull();
  });
});

describe('보냄 안내와 실패 안내', () => {
  it('N1 방금 보낸 요청을 취소하면 "요청을 보냈어요"를 지운다', async () => {
    const { user } = await open();
    await send(user, 'name@example.com');
    await screen.findByText('요청을 보냈어요.');
    await user.click(
      await screen.findByRole('button', {
        name: 'name@example.com 요청 취소',
      })
    );
    await waitFor(() =>
      expect(screen.queryByText('요청을 보냈어요.')).not.toBeInTheDocument()
    );
  });

  it('N4 읽어 둔 링크가 있으면 다시 읽기에 실패해도 링크를 계속 보인다', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, retryDelay: 1 } },
    });
    render(
      <QueryClientProvider client={client}>
        <StudentInviteDialog onClose={vi.fn()} />
      </QueryClientProvider>
    );
    await screen.findByRole('button', { name: '링크 복사' });
    server.get.mockImplementation(async () => {
      throw fail(500, 'X');
    });
    await client.refetchQueries();
    const states = client.getQueryCache().getAll();
    await waitFor(
      () => expect(states.some((q) => q.state.status === 'error')).toBe(true),
      { timeout: 15000 }
    );
    expect(
      screen.getByRole('button', { name: '링크 복사' })
    ).toBeInTheDocument();
    expect(
      screen.queryByText('초대 링크를 불러오지 못했어요.')
    ).not.toBeInTheDocument();
  });
});

describe('켜고 끄기 실패 안내', () => {
  const FAILED = '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요';
  const failed = () =>
    toasts.mock.calls.filter(([message]) => message === FAILED);
  const press = async (closeFirst: boolean) => {
    let reject!: (reason: unknown) => void;
    server.put.mockImplementationOnce(
      () => new Promise((_, no) => (reject = no))
    );
    const user = userEvent.setup();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const view = render(
      <QueryClientProvider client={client}>
        <StudentInviteDialog onClose={vi.fn()} />
      </QueryClientProvider>
    );
    await user.click(
      await screen.findByRole('switch', { name: '초대 링크 켜기' })
    );
    await waitFor(() => expect(server.put).toHaveBeenCalled());
    if (closeFirst) {
      view.rerender(
        <QueryClientProvider client={client}>{null}</QueryClientProvider>
      );
    }
    reject(fail(500, 'X'));
    await waitFor(() => expect(failed()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(failed()).toHaveLength(1);
  };

  it('창이 열려 있으면 안내가 한 번만 나온다', async () => {
    await press(false);
  });

  it('응답 전에 창을 닫아도 실패를 알린다', async () => {
    await press(true);
  });
});
