import type { ReactNode } from 'react';

import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { FreeRoom } from '@/features/teaching-lesson/components/free-room';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  send: vi.fn(),
  roomId: 7 as number | null,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a
      href={href}
      {...rest}
    >
      {children}
    </a>
  ),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: { track: 'FREE', primaryStudyRoomId: mocks.roomId },
  }),
}));
vi.mock('@/store', () => ({
  useMemberStore: (selector: (s: { member: { name: string } }) => unknown) =>
    selector({ member: { name: '민서' } }),
}));
vi.mock('@/features/teaching-lesson/hooks/use-lesson', () => ({
  useWeeklyQuestionMutation: () => ({
    mutateAsync: mocks.send,
    isPending: false,
  }),
}));
vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  showBottomToast: (message: string) => mocks.toast(message),
}));

describe('대조표 #10·#11 학생 스터디룸 메뉴 이동 대상', () => {
  const nav = (track: 'FREE' | 'ONE' | 'PAID') =>
    buildShellNav({
      role: 'ROLE_STUDENT',
      track,
      roomId: 7,
      sliceOneEnabled: true,
    });

  it('1:1 학생의 사이드바·하단 탭 스터디룸은 수업노트 화면(/lesson)으로 간다', () => {
    const result = nav('ONE');
    expect(result.sidebar.find((i) => i.label === '스터디룸')?.href).toBe(
      '/study-rooms/7/lesson'
    );
    expect(result.tabs.find((i) => i.label === '스터디룸')?.href).toBe(
      '/study-rooms/7/lesson'
    );
  });

  it('무료 학생의 사이드바 스터디룸은 무료 스터디룸 화면으로 간다(방이 없어도 보인다)', () => {
    const free = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'FREE',
      roomId: undefined,
      sliceOneEnabled: true,
    });
    expect(free.sidebar.find((i) => i.label === '스터디룸')?.href).toBe(
      '/dashboard/student/room'
    );
  });

  it('58일 학생의 사이드바 이름은 교무실이다', () => {
    expect(
      nav('PAID').sidebar.find((i) => i.href === '/study-rooms/7/note')?.label
    ).toBe('교무실');
  });

  it('58일 학생의 교무실 탭은 그대로 교무실(/note)로 간다', () => {
    expect(nav('PAID').tabs.find((i) => i.label === '교무실')?.href).toBe(
      '/study-rooms/7/note'
    );
  });
});

describe('대조표 #12 무료 학생 스터디룸 화면', () => {
  beforeEach(() => {
    mocks.toast.mockReset();
    mocks.send.mockReset();
    mocks.roomId = 7;
  });

  it('받은 것이 없으면 빈 문구와 레벨 테스트 버튼, 묻기, 58일 안내가 보인다', () => {
    render(<FreeRoom />);
    expect(screen.getByTestId('free-room-empty').textContent).toContain(
      '아직 받은 것이 없어요'
    );
    expect(
      screen
        .getByRole('link', { name: '58일 레벨 테스트 받기' })
        .getAttribute('href')
    ).toBe('/level');
    expect(
      screen.getByText('무료 스터디룸 · 오독공 선생님이 같이 봐요')
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: '58일 프로그램 보기' })
        .getAttribute('href')
    ).toBe('/courses');
  });

  it('방이 아직 없으면 보내기를 막고 이유를 글로 보인다', () => {
    mocks.roomId = null;
    render(<FreeRoom />);
    expect(screen.getByTestId('free-room-ask-note')).toBeTruthy();
    expect(
      (screen.getByTestId('free-room-send') as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('질문을 쓰고 보내면 요청이 나가고 알림이 뜬다. 빈 질문은 보낼 수 없다', async () => {
    mocks.send.mockResolvedValue({});
    render(<FreeRoom />);
    const button = screen.getByTestId('free-room-send') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('질문'), {
      target: { value: '외분점 공식에서 왜 빼는지 모르겠어요' },
    });
    fireEvent.click(button);
    await waitFor(() => expect(mocks.send).toHaveBeenCalled());
    expect(mocks.send.mock.calls[0]?.[0].content).toBe(
      '외분점 공식에서 왜 빼는지 모르겠어요'
    );
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
  });

  it('이번 주 질문을 이미 보냈으면 그 이유를 알린다', async () => {
    mocks.send.mockRejectedValue({
      response: { data: { code: 'WEEKLY_QUESTION_LIMIT' } },
    });
    render(<FreeRoom />);
    fireEvent.change(screen.getByLabelText('질문'), {
      target: { value: '또 질문' },
    });
    fireEvent.click(screen.getByTestId('free-room-send'));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
  });
});
