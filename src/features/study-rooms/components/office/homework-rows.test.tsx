import type { ReactNode } from 'react';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HomeworkRows } from './homework-rows';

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
vi.mock('@/features/homework/components/dropdown', () => ({
  HomeworkDropdown: () => <button type="button">메뉴</button>,
}));

const student = (over: Record<string, unknown> = {}) =>
  ({
    id: 11,
    title: '3강 유형 연습 10',
    deadline: '2026-12-08T23:59:00',
    status: 'NOT_SUBMIT',
    modDate: '2026-12-06T10:00:00',
    ...over,
  }) as never;

describe('R6 C-1 교무실 과제 탭 행 목록(시안 t-room .lec)', () => {
  afterEach(cleanup);

  it('T-HW-ROWS-1 학생 줄은 제목·마감·제출 상태를 보이고 줄을 누르면 과제 상세로 간다', () => {
    render(
      <HomeworkRows
        role="student"
        studyRoomId={760}
        isPending={false}
        items={[student(), student({ id: 12, status: 'SUBMIT' })]}
      />
    );
    const rows = screen.getAllByTestId('homework-list-item');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute('href', '/study-rooms/760/homework/11');
    expect(rows[0]).toHaveTextContent('마감 12/08 23:59');
    expect(screen.getAllByTestId('student-check-submit')[0]).toHaveTextContent(
      '미제출'
    );
    expect(screen.getAllByTestId('student-check-submit')[1]).toHaveTextContent(
      '제출 완료'
    );
  });

  it('T-HW-ROWS-2 선생님 줄은 제출 n/N 과 수정·삭제 메뉴를 보인다', () => {
    render(
      <HomeworkRows
        role="teacher"
        studyRoomId={760}
        isPending={false}
        onRefresh={vi.fn()}
        items={[student({ submittedCount: 22, totalStudentCount: 38 })]}
      />
    );
    expect(screen.getByTestId('student-check-submit')).toHaveTextContent(
      '제출 22/38'
    );
    expect(screen.getByRole('button', { name: '메뉴' })).toBeInTheDocument();
  });

  it('T-HW-ROWS-3 거절: 과제가 0건이면 빈 상태 안내를 보이고 행을 그리지 않는다', () => {
    render(
      <HomeworkRows
        role="student"
        studyRoomId={760}
        isPending={false}
        items={[]}
      />
    );
    expect(screen.getByTestId('homework-rows-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('homework-list-item')).not.toBeInTheDocument();
  });
});
