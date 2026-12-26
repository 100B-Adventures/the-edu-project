import { LectureList } from '@/features/study-rooms/components/office/lecture-list';
import {
  formatDuration,
  progressPercent,
} from '@/features/study-rooms/components/office/lecture-list-model';
import { RoomPreviewButton } from '@/features/study-rooms/components/office/room-preview-button';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  memberId: 5 as number | undefined,
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a
      href={href}
      {...rest}
    >
      {children}
    </a>
  ),
}));
vi.mock('@/store', () => ({
  useMemberStore: (selector: (s: { member: { id?: number } }) => unknown) =>
    selector({ member: { id: mocks.memberId } }),
}));

const lectures = [
  {
    lessonId: 1,
    courseId: 7,
    orderNo: 1,
    title: '다항식의 연산',
    durationSec: 2538,
    thumbnailUrl: '/t/1.jpg',
    progressStatus: 'COMPLETED',
  },
  {
    lessonId: 2,
    courseId: 7,
    orderNo: 2,
    title: '항등식',
    durationSec: null,
    thumbnailUrl: null,
    progressStatus: 'IN_PROGRESS',
  },
  {
    lessonId: 3,
    courseId: 7,
    orderNo: 3,
    title: '나머지정리',
    durationSec: 600,
    thumbnailUrl: null,
    progressStatus: 'NOT_STARTED',
  },
];

describe('교무실 강의 목록 (시안 t-room .lec)', () => {
  beforeEach(() => mocks.push.mockReset());

  it('L-0 썸네일이 없으면 방 그림을 대신 쓴다', () => {
    const { container } = render(
      <LectureList
        lectures={lectures}
        status="ready"
        showProgress
        onRetry={() => {}}
      />
    );
    const sources = [...container.querySelectorAll('img')].map((img) =>
      img.getAttribute('src')
    );
    expect(sources).toEqual([
      '/t/1.jpg',
      '/studyroom/room-art.jpg',
      '/studyroom/room-art.jpg',
    ]);
  });

  it('L-1 강의마다 줄이 생기고 길이 알약과 강좌 수강 화면 링크가 있다', () => {
    render(
      <LectureList
        lectures={lectures}
        status="ready"
        showProgress
        onRetry={vi.fn()}
      />
    );
    const rows = screen.getAllByTestId('lecture-row');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveAttribute('href', '/courses/7/learn');
    expect(rows[0]).toHaveTextContent('1강 다항식의 연산');
    expect(rows[0]).toHaveTextContent('42:18');
  });

  it('L-2 학생은 다 봤어요·보는 중·아직 안 봤어요 상태를 본다', () => {
    render(
      <LectureList
        lectures={lectures}
        status="ready"
        showProgress
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText('다 봤어요')).toBeInTheDocument();
    expect(screen.getByText('보는 중')).toBeInTheDocument();
    expect(screen.getByText('아직 안 봤어요')).toBeInTheDocument();
  });

  it('L-5 진행 막대는 다 봤어요에만 그려지고 보는 중·안 봄은 문구만 있다(가짜 진도 금지)', () => {
    render(
      <LectureList
        lectures={lectures}
        status="ready"
        showProgress
        onRetry={vi.fn()}
      />
    );
    const rows = screen.getAllByTestId('lecture-row');
    expect(
      rows[0]?.querySelector('[data-testid="lecture-progress-bar"]')
    ).not.toBeNull();
    expect(
      rows[1]?.querySelector('[data-testid="lecture-progress-bar"]')
    ).toBeNull();
    expect(
      rows[2]?.querySelector('[data-testid="lecture-progress-bar"]')
    ).toBeNull();
  });

  it('L-3 선생님은 시청 상태를 보지 않는다(거절해야 하는 입력: showProgress=false)', () => {
    render(
      <LectureList
        lectures={lectures}
        status="ready"
        showProgress={false}
        onRetry={vi.fn()}
      />
    );
    expect(screen.queryByText('다 봤어요')).toBeNull();
  });

  it('L-6 자료 주소가 있는 강의에만 "자료 PDF" 버튼이 있고 없는 강의에는 아무것도 그리지 않는다(DD-04)', () => {
    render(
      <LectureList
        lectures={[
          { ...lectures[0]!, materialUrl: 'https://m.example/1.pdf' },
          lectures[1]!,
          { ...lectures[2]!, materialUrl: null },
        ]}
        status="ready"
        showProgress
        onRetry={vi.fn()}
      />
    );
    const buttons = screen.getAllByTestId('lecture-material');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAttribute('href', 'https://m.example/1.pdf');
    expect(buttons[0]).toHaveTextContent('자료 PDF');
    expect(screen.queryByText('자료 없음')).toBeNull();
  });

  it('L-7 강의가 0건이면 시안의 빈 상태 문구를 보인다', () => {
    render(
      <LectureList
        lectures={[]}
        status="empty"
        showProgress
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByTestId('lecture-list-empty')).toHaveTextContent(
      '아직 올린 강의가 없어요'
    );
  });

  it('L-8 강의 요청 실패면 다시 불러오기 버튼이 동작한다', () => {
    const onRetry = vi.fn();
    render(
      <LectureList
        lectures={[]}
        status="error"
        showProgress
        onRetry={onRetry}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '강의 다시 불러오기' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('L-4 진행 칸 수와 길이 표기 경계값', () => {
    expect(progressPercent('COMPLETED')).toBe(100);
    expect(progressPercent('IN_PROGRESS')).toBe(0);
    expect(progressPercent('NOT_STARTED')).toBe(0);
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(0)).toBe('');
    expect(formatDuration(65)).toBe('1:05');
  });
});

describe('교무실 프리뷰 버튼(옛 방 머리와 함께 사라졌던 기능)', () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.memberId = 5;
  });

  it('P-1 누르면 즉시 여는 중으로 바뀌고 프리뷰 주소로 이동한다', () => {
    render(<RoomPreviewButton studyRoomId={759} />);
    fireEvent.click(screen.getByTestId('room-preview-button'));
    expect(mocks.push).toHaveBeenCalledWith('/study-room-preview/759/5');
    expect(screen.getByTestId('room-preview-button')).toHaveTextContent(
      '여는 중'
    );
  });

  it('P-2 내 정보가 아직 없으면 눌린 표시만 하고 이동하지 않는다', () => {
    mocks.memberId = undefined;
    render(<RoomPreviewButton studyRoomId={759} />);
    fireEvent.click(screen.getByTestId('room-preview-button'));
    expect(screen.getByTestId('room-preview-button')).toHaveTextContent(
      '여는 중'
    );
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
