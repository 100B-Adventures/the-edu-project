import {
  type NotificationTargetMetadata,
  getNotificationTarget,
  getShellNoticeTarget,
} from '@/entities/notification/core/notification-target';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type TargetCase = {
  category: string;
  metadata: NotificationTargetMetadata;
  expected: string | null;
};

const CATEGORY_TARGET_CASES: TargetCase[] = [
  {
    category: 'TEACHING_NOTE',
    metadata: { studyRoomId: '7', teachingNoteId: '11' },
    expected: '/study-rooms/7/note/11',
  },
  {
    category: 'STUDY_ROOM',
    metadata: { studyRoomId: '7', noticeId: '3' },
    expected: '/study-rooms/7/notice',
  },
  {
    category: 'STUDY_ROOM',
    metadata: { studyRoomId: '7', messageId: '3' },
    expected: '/dashboard/student',
  },
  {
    category: 'STUDY_ROOM',
    metadata: { publicNoteId: '29' },
    expected: '/community/notes/29',
  },
  {
    category: 'QNA',
    metadata: { studyRoomId: '7', qnaId: '13' },
    expected: '/study-rooms/7/qna/13',
  },
  {
    category: 'HOMEWORK',
    metadata: { studyRoomId: '7', homeworkId: '17' },
    expected: '/study-rooms/7/homework/17',
  },
  {
    category: 'COLUMN_ARTICLE',
    metadata: { articleId: '19' },
    expected: '/community/column/19',
  },
  {
    category: 'INQUIRY',
    metadata: { inquiryId: '23' },
    expected: '/inquiry/23',
  },
  {
    category: 'PIN_ADDED',
    metadata: { nodeId: '31', pageId: '37', pinId: '41' },
    expected: '/dashboard/student/unit-notes/31?page=37&pin=41',
  },
  {
    category: 'SOLUTION_COMMENT',
    metadata: { solutionNoteId: '43' },
    expected: '/dashboard/student/solution-notes/43',
  },
  {
    category: 'TODAY_TASK',
    metadata: { reminderDate: '2026-12-03', dayNo: '4' },
    expected: '/dashboard/student',
  },
  {
    category: 'COMMUNITY_COMMENT',
    metadata: { targetType: 'PUBLIC_NOTE', targetId: '47' },
    expected: '/community/notes/47',
  },
  { category: 'NOTICE', metadata: null, expected: null },
  { category: 'SYSTEM', metadata: null, expected: null },
  { category: 'ALL', metadata: null, expected: null },
];

describe('S13 알림 종류별 대상 화면 계약', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(CATEGORY_TARGET_CASES)(
    'S13-T1 $category 알림은 정의된 대상 화면으로 이동한다',
    ({ category, metadata, expected }) => {
      expect(getNotificationTarget(category, metadata)).toBe(expected);
    }
  );

  it('S13-T2 구형·불완전 metadata는 undefined URL 대신 안전한 목록으로 이동한다', () => {
    const targets = [
      getNotificationTarget('TEACHING_NOTE', { teachingNoteId: '1100' }),
      getNotificationTarget('QNA', {
        studyRoomId: 'undefined',
        qnaId: '13',
      }),
      getNotificationTarget('HOMEWORK', {
        studyRoomId: 'null',
        homeworkId: '17',
      }),
      getNotificationTarget('PIN_ADDED', {
        nodeId: '31',
        pageId: 'undefined',
        pinId: 'NaN',
      }),
    ];

    expect(targets).toEqual([
      '/mypage?tab=profile',
      '/mypage?tab=profile',
      '/mypage?tab=profile',
      '/dashboard/student/unit-notes/31',
    ]);
    expect(
      targets.every((target) => !target?.match(/undefined|null|nan/i))
    ).toBe(true);
  });

  it('S13-T3 셸 플래그가 꺼지면 공지 전용 대상은 생성하지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');

    expect(
      getShellNoticeTarget('STUDY_ROOM', {
        studyRoomId: '7',
        noticeId: '3',
      })
    ).toBeNull();
  });
});
