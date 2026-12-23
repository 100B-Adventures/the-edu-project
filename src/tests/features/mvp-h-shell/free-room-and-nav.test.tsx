import type { ReactNode } from 'react';

import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { FreeRoom } from '@/features/teaching-lesson/components/free-room';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
  useNoteAttachmentsQuery: () => ({ data: undefined, isPending: false }),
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

describe('3.1.9 AC-89b 무료 학생 스터디룸 화면', () => {
  it('T-FREE-ROOM-1 "수업을 신청하면 열려요" 와 1:1 수업 신청서 쓰기 버튼 하나만 보인다', () => {
    render(<FreeRoom />);
    expect(screen.getByText(/수업을 신청하면 열려요/)).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: '1:1 수업 신청서 쓰기' })
        .getAttribute('href')
    ).toBe('/teachers');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByLabelText('질문')).toBeNull();
  });
});
