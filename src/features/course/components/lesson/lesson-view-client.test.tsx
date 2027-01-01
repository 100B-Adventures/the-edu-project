import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { LessonViewClient } from './lesson-view-client';

const mocks = vi.hoisted(() => ({
  course: undefined as unknown,
  enroll: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../hooks', () => ({
  useCourseDetailQuery: () => ({ data: mocks.course }),
  useCourseLessonsQuery: () => ({
    data: [
      {
        lessonId: 1,
        title: '2차시',
        orderIndex: 2,
        isLocked: true,
        contentRef: null,
        progressStatus: 'NOT_STARTED',
        problems: [],
        unitName: null,
        durationSec: null,
        thumbnailUrl: null,
      },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useEnrollCourseMutation: () => ({ mutate: mocks.enroll, isPending: false }),
  useUpdateLessonProgressMutation: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useLessonSegmentsQuery: () => ({}),
}));

describe('잠긴 차시 단추', () => {
  beforeEach(() => {
    mocks.course = undefined;
    mocks.enroll.mockReset();
  });

  test('결제 코스면 제목·설명이 결제 안내로 바뀌고 "상품 보기"가 상품 화면을 가리킨다', () => {
    mocks.course = { paymentRequired: true, productPath: '/program' };
    render(<LessonViewClient courseId={1002} />);

    expect(screen.getByText('결제하면 열려요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 보기' })).toHaveAttribute(
      'href',
      '/program'
    );
    expect(screen.queryByText(/무료로/)).not.toBeInTheDocument();
  });

  test('거절: 일반 코스에는 "상품 보기"가 없고 무료 신청 단추가 그대로다', () => {
    mocks.course = { paymentRequired: false, productPath: null };
    render(<LessonViewClient courseId={1000} />);

    screen.getByRole('button', { name: '무료로 수강 신청하기' }).click();

    expect(mocks.enroll).toHaveBeenCalledTimes(1);
    expect(screen.getByText('수강 신청하면 열려요')).toBeInTheDocument();
    expect(screen.queryByText('상품 보기')).not.toBeInTheDocument();
  });

  test('코스 상세를 못 읽으면 지금처럼 무료 신청 단추를 둔다', () => {
    render(<LessonViewClient courseId={1000} />);

    expect(
      screen.getByRole('button', { name: '무료로 수강 신청하기' })
    ).toBeInTheDocument();
  });
});
