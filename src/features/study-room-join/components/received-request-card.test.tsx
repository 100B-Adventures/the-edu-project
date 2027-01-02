import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ReceivedRequestSection } from './received-request-card';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  push: vi.fn(),
  member: { id: 1, role: 'ROLE_STUDENT' } as {
    id: number;
    role: string;
  } | null,
}));

vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, post: mocks.post } },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: mocks.member }),
}));

const renderWithQuery = (ui: ReactNode) => {
  const queryClient = new QueryClient();
  const view = render(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
  return { ...view, queryClient };
};

const request = (id: number, teacherName = '김도윤', studyRoomId = 7) => ({
  id,
  teacherName,
  studyRoomId,
  studyRoomName: '고2 대수 화목반',
  expiresAt: '2027-01-15T20:13:00',
});
const ok = (data: unknown) => ({ status: 200, message: '성공입니다.', data });
const failure = (status: number, code: string, message = '서버 글') =>
  new AxiosError('failed', 'ERR', undefined, undefined, {
    status,
    data: { status, code, message },
  } as AxiosResponse);
const list = (...items: ReturnType<typeof request>[]) =>
  mocks.get.mockResolvedValue(ok({ items }));
const button = (name: string) => screen.getByRole('button', { name });
const card = () => screen.queryByTestId('received-request-card');
const notice = () => screen.queryByTestId('received-request-notice');
const found = () => screen.findByTestId('received-request-card');

describe('학생 홈의 받은 요청 카드', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mocks.member = { id: 1, role: 'ROLE_STUDENT' };
  });

  it('불러오는 중과 요청 없음에는 홈에 아무것도 더하지 않는다', async () => {
    list();
    const { container } = renderWithQuery(<ReceivedRequestSection />);
    const announcer = screen.getByRole('status');
    expect(announcer).toBeEmptyDOMElement();
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(mocks.get.mock.calls[0]?.[0]).toBe(
      '/student/join-requests/received'
    );
    // 자리를 차지하지 않는 빈 읽기 영역 말고는 아무것도 없다(N5).
    await waitFor(() => expect(container.firstElementChild).toBe(announcer));
    expect(container.childElementCount).toBe(1);
  });

  it('학생이 아니면 조회하지 않는다', () => {
    mocks.member = { id: 2, role: 'ROLE_TEACHER' };
    renderWithQuery(<ReceivedRequestSection />);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('한 건: 선생님, 수업, 수락하면 보이는 것을 보이고 이름에 가림 표시를 단다', async () => {
    list(request(31));
    renderWithQuery(<ReceivedRequestSection />);
    const heading = await screen.findByRole('heading', {
      name: '김도윤 선생님이 수업에 초대했어요',
    });
    // 선생님 이름은 section 의 aria-label 에도 있어 section 에서 가린다(N1).
    expect(heading.closest('section')).toHaveAttribute(
      'data-clarity-mask',
      'True'
    );
    expect(
      screen.getByText('내 노트와 수업 문제 풀이, 최근 학습 기록')
    ).toBeVisible();
    expect(screen.getByText('아는 선생님이 아니면 거절하세요')).toBeVisible();
    expect(button('수락')).toHaveClass('bg-odok-key');
  });

  it('C1 수락: 본문 없이 A8 을 부르고 수업 화면으로 옮긴다', async () => {
    list(request(31));
    mocks.post.mockResolvedValue(ok({ result: 'CONNECTED', studyRoomId: 7 }));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(mocks.post).toHaveBeenCalledWith(
      '/student/join-requests/31/accept',
      undefined,
      expect.anything()
    );
    expect(mocks.push).toHaveBeenCalledWith('/study-rooms/7/lesson');
    expect(window.sessionStorage.getItem('odokgong.just-connected')).toContain(
      '김도윤'
    );
  });

  it('C9 수락 중에는 잠기고 두 번 눌러도 한 번만 보낸다', async () => {
    list(request(31));
    mocks.post.mockReturnValue(new Promise(() => undefined));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    const accept = button('수락');
    act(() => {
      accept.click();
      accept.click();
    });
    expect(button('연결하는 중')).toBeDisabled();
    expect(button('거절')).toBeDisabled();
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it('C8 자리 없음: 옮기지 않고 까닭을 보이며 카드가 남는다', async () => {
    list(request(31));
    mocks.post.mockResolvedValue(ok({ result: 'ROOM_FULL', studyRoomId: 7 }));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      '지금은 자리가 없어요. 선생님에게 알려 주세요'
    );
    expect(button('수락')).toBeEnabled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('C34 모집 마감: 서버 글 대신 학생용 글을 쓰고 다시 누르면 수락된다', async () => {
    list(request(31));
    mocks.post
      .mockRejectedValueOnce(
        failure(409, 'STUDY_ROOM_CLOSED', '모집을 다시 열면 보낼 수 있어요')
      )
      .mockResolvedValueOnce(ok({ result: 'CONNECTED', studyRoomId: 7 }));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      '지금은 학생을 받지 않는 수업이라 연결하지 못했어요. 요청은 남아 있으니 선생님이 다시 열면 수락할 수 있어요'
    );
    expect(screen.queryByText('모집을 다시 열면 보낼 수 있어요')).toBeNull();
    await userEvent.click(button('수락'));
    expect(mocks.push).toHaveBeenCalledWith('/study-rooms/7/lesson');
  });

  it.each([
    [
      503,
      'JOIN_REQUEST_UNAVAILABLE',
      '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
    ],
    [500, 'UNKNOWN', '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요'],
    [403, 'UNKNOWN', '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요'],
    [0, '', '수락하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요'],
  ])('수락 오류 %s 는 카드를 남긴다', async (status, code, message) => {
    list(request(31));
    mocks.post.mockRejectedValue(
      status ? failure(status, code) : new AxiosError('Network Error')
    );
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(card()).toBeVisible();
    expect(button('수락')).toBeEnabled();
  });

  it('C35 취소·삭제된 수업: 안내 줄로 바뀌고 목록에서 빠져도 남으며 닫으면 사라진다', async () => {
    list(request(31));
    mocks.post.mockRejectedValue(failure(409, 'JOIN_REQUEST_CANCELLED'));
    const { queryClient } = renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    list();
    await act(() => queryClient.refetchQueries());
    expect(notice()).toHaveTextContent('선생님이 요청을 취소했어요');
    expect(card()).toBeNull();
    await userEvent.click(button('닫기'));
    expect(notice()).toBeNull();
  });

  it('C9 기한 지남: 안내를 보이고 확인을 누르면 사라진다', async () => {
    list(request(31));
    mocks.post.mockRejectedValue(failure(410, 'JOIN_REQUEST_EXPIRED'));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(notice()).toHaveTextContent(
      '기한이 지난 요청이에요. 선생님께 다시 보내 달라고 해 주세요'
    );
    await userEvent.click(button('확인'));
    expect(notice()).toBeNull();
    expect(card()).toBeNull();
  });

  it.each([
    [404, 'JOIN_REQUEST_NOT_FOUND'],
    [409, 'JOIN_REQUEST_ALREADY_REJECTED'],
  ])(
    'C36 다른 기기에서 끝났거나 선생님이 정지된 요청(%s %s)은 까닭 없이 사라진다',
    async (status, code) => {
      list(request(31));
      mocks.post.mockRejectedValue(failure(status, code));
      renderWithQuery(<ReceivedRequestSection />);
      await found();
      await userEvent.click(button('수락'));
      await waitFor(() => expect(card()).toBeNull());
      expect(screen.queryByRole('alert')).toBeNull();
      expect(mocks.get).toHaveBeenCalledTimes(2);
    }
  );

  it('이미 수락한 요청(409)은 카드를 남기지 않고 수업으로 간다', async () => {
    list(request(31));
    mocks.post.mockRejectedValue(failure(409, 'JOIN_REQUEST_ALREADY_ACCEPTED'));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(mocks.push).toHaveBeenCalledWith('/study-rooms/7/lesson');
  });

  it('C4 거절: A9 를 부르고 선생님에게 알리지 않는다는 줄로 바뀐다', async () => {
    list(request(31));
    mocks.post.mockResolvedValue(ok(null));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('거절'));
    expect(mocks.post).toHaveBeenCalledWith(
      '/student/join-requests/31/reject',
      undefined,
      expect.anything()
    );
    expect(notice()).toHaveTextContent(
      '거절했어요. 선생님에게는 알리지 않아요'
    );
    expect(
      screen.getByTestId('received-request-rejected-icon')
    ).toBeInTheDocument();
    // N5 초점은 안내 줄로, 미리 그려 둔 읽기 영역에 글이 들어간다.
    expect(notice()).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(
      '거절했어요. 선생님에게는 알리지 않아요'
    );
    await userEvent.click(button('닫기'));
    expect(notice()).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it.each([
    [410, 'JOIN_REQUEST_EXPIRED'],
    [404, 'JOIN_REQUEST_NOT_FOUND'],
    [409, 'JOIN_REQUEST_ALREADY_ACCEPTED'],
    [409, 'JOIN_REQUEST_CANCELLED'],
  ])('거절 오류 %s %s 는 카드를 없앤다', async (status, code) => {
    list(request(31));
    mocks.post.mockRejectedValue(failure(status, code));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('거절'));
    await waitFor(() => expect(card()).toBeNull());
  });

  it('거절이 서버 장애면 카드가 남는다', async () => {
    list(request(31));
    mocks.post.mockRejectedValue(failure(503, 'X'));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('거절'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요'
    );
    expect(button('거절')).toBeEnabled();
  });

  it('여러 건: 다섯 건을 모두 보이고 주황 단추는 첫 카드 하나다', async () => {
    list(
      ...['김도윤', '박서준', '이하늘', '정유진', '최민재'].map((n, i) =>
        request(i + 1, n)
      )
    );
    renderWithQuery(<ReceivedRequestSection />);
    await waitFor(() =>
      expect(screen.getAllByTestId('received-request-card')).toHaveLength(5)
    );
    const accepts = screen.getAllByRole('button', { name: '수락' });
    expect(accepts.filter((b) => b.classList.contains('bg-odok-key'))).toEqual([
      accepts[0],
    ]);
  });

  it('조회 실패: 한 줄 안내와 다시 불러오기를 보인다', async () => {
    mocks.get.mockRejectedValueOnce(failure(500, 'X'));
    renderWithQuery(<ReceivedRequestSection />);
    expect(
      await screen.findByText('받은 요청을 불러오지 못했어요')
    ).toBeVisible();
    list(request(31));
    await userEvent.click(button('다시 불러오기'));
    expect(await found()).toBeVisible();
  });

  it('N4 거절한 뒤 목록을 다시 읽어 여섯째 요청이 보인다', async () => {
    const six = [1, 2, 3, 4, 5, 6].map((id) => request(id, `선생${id}`));
    list(...six.slice(0, 5));
    mocks.post.mockResolvedValue(ok(null));
    renderWithQuery(<ReceivedRequestSection />);
    await waitFor(() =>
      expect(screen.getAllByTestId('received-request-card')).toHaveLength(5)
    );
    list(...six.slice(1));
    await userEvent.click(screen.getAllByRole('button', { name: '거절' })[0]!);
    expect(await screen.findByRole('heading', { name: /선생6/ })).toBeVisible();
    expect(notice()).toHaveTextContent('거절했어요');
  });

  it('N7 수락 요청은 30초에 끊고, 끊기면 다시 눌러 연결한다', async () => {
    list(request(31));
    mocks.post
      .mockRejectedValueOnce(new AxiosError('timeout', 'ECONNABORTED'))
      .mockResolvedValueOnce(ok({ result: 'CONNECTED', studyRoomId: 7 }));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    expect(mocks.post.mock.calls[0]?.[2]).toMatchObject({ timeout: 30_000 });
    expect(screen.getByRole('alert')).toHaveTextContent('다시 눌러 주세요');
    await userEvent.click(button('수락'));
    expect(mocks.push).toHaveBeenCalledWith('/study-rooms/7/lesson');
  });

  it('M1 끊긴 뒤 거절을 눌렀는데 이미 수락돼 있으면 연결됐다고 알리고 수업 길을 준다', async () => {
    list(request(31));
    mocks.post
      .mockRejectedValueOnce(new AxiosError('Network Error'))
      .mockRejectedValueOnce(failure(409, 'JOIN_REQUEST_ALREADY_ACCEPTED'));
    renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    await userEvent.click(button('거절'));
    expect(notice()).toHaveTextContent('김도윤 선생님과 연결됐어요');
    expect(
      screen.getByRole('link', { name: '스터디룸으로 이동하기' })
    ).toHaveAttribute('href', '/study-rooms/7/lesson');
  });

  const dropped = async (rooms: () => Promise<unknown>) => {
    let items = [request(31)];
    mocks.get.mockImplementation((url: string) =>
      url === '/student/dashboard/study-rooms'
        ? rooms()
        : Promise.resolve(ok({ items }))
    );
    mocks.post.mockRejectedValue(new AxiosError('Network Error'));
    const view = renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    items = [];
    await act(() => view.queryClient.refetchQueries());
  };

  it('M2 끊긴 뒤 목록에서 빠졌고 내 수업에 있으면 연결 안내를 보인다', async () => {
    await dropped(() =>
      Promise.resolve(
        ok([{ id: 7, name: '고2 대수 화목반', teacherName: '김도윤' }])
      )
    );
    await waitFor(() =>
      expect(notice()).toHaveTextContent('김도윤 선생님과 연결됐어요')
    );
    expect(card()).toBeNull();
  });

  it('M2 내 수업을 확인하지 못하면 카드와 오류 글을 남긴다', async () => {
    await dropped(() => Promise.reject(failure(500, 'X')));
    expect(card()).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('다시 눌러 주세요');
  });

  it('회원이 바뀐 뒤 늦게 온 수락 응답으로는 옮기지 않고 앞 회원의 카드가 남지 않는다', async () => {
    list(request(31));
    let resolve: (value: unknown) => void = () => undefined;
    mocks.post.mockReturnValue(new Promise((done) => (resolve = done)));
    const view = renderWithQuery(<ReceivedRequestSection />);
    await found();
    await userEvent.click(button('수락'));
    mocks.member = { id: 2, role: 'ROLE_STUDENT' };
    list();
    view.rerender(<ReceivedRequestSection />);
    await act(async () => resolve(ok({ result: 'CONNECTED', studyRoomId: 7 })));
    expect(mocks.push).not.toHaveBeenCalled();
    expect(card()).toBeNull();
  });
});
