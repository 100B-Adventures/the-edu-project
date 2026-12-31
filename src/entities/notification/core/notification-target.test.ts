import { domain } from '@/entities/notification/core';
import {
  type NotificationTargetMetadata,
  getNotificationTarget,
  getShellNoticeTarget,
} from '@/entities/notification/core/notification-target';
import { TargetMetadataSchema } from '@/entities/notification/infrastructure/notification.dto';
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
    expected: '/dashboard/student#received',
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
    expected: '/dashboard/student/unit-notes/31?pageId=37&pinId=41',
  },
  {
    category: 'PIN_ADDED',
    metadata: { solutionNoteId: '43', versionNo: '2', pinId: '41' },
    expected: '/dashboard/student/solution-notes/43?versionNo=2&pinId=41',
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
  {
    category: 'LESSON_REQUEST',
    metadata: { requestId: '5' },
    expected: '/dashboard/teacher/requests',
  },
  {
    category: 'LESSON_REQUEST',
    metadata: { requestId: '5', targetPath: '/teachers' },
    expected: '/teachers',
  },
  {
    category: 'LESSON_REQUEST',
    metadata: { requestId: '5', targetPath: '//evil.example' },
    expected: '/dashboard/teacher/requests',
  },
  {
    category: 'TUTORIAL_DONE',
    metadata: { studentId: '9' },
    expected: '/dashboard/teacher/requests',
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

describe('S13 STUDY_ROOM 알림 분류 표기', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const label = (targetMetadata: Record<string, string>) =>
    domain.schema.parse({
      id: 9,
      message: 'x',
      category: 'STUDY_ROOM',
      targetMetadata,
      regDate: '2026-12-04T09:00:00',
      read: false,
    }).categoryKorean;

  it('T-NOTI-S13-L1 베스트 선정 알림은 스터디룸 초대가 아니라 베스트로 표기된다', () => {
    expect(label({ publicNoteId: '6' })).toBe('베스트');
  });

  it('T-NOTI-S13-L2 초대·공지·선생님 메시지 표기는 그대로다', () => {
    expect(label({ studyRoomId: '7' })).toBe('스터디룸 초대');
    expect(label({ studyRoomId: '7', noticeId: '2' })).toBe('공지');
    expect(label({ studyRoomId: '7', messageId: '3' })).toBe('선생님 메시지');
  });

  it('T-NOTI-S13-L3 거절: 메시지 알림이 이동 없음(null)이 되지 않는다', () => {
    const parsed = domain.schema.parse({
      id: 10,
      message: '선생님이 한마디 보냈어요',
      category: 'STUDY_ROOM',
      targetMetadata: { studyRoomId: '7', messageId: '3' },
      regDate: '2026-12-04T09:00:00',
      read: false,
    });
    expect(parsed.targetUrl).toBe('/dashboard/student#received');
  });
});

describe('PIN-3 서버가 보내는 풀이 핀 metadata 는 읽는 틀을 지나 그 핀에 닿는다', () => {
  it('versionNo 를 버리지 않는다', () => {
    const metadata = TargetMetadataSchema.parse({
      solutionNoteId: '40',
      versionNo: '2',
      pinId: '41',
    });
    expect(getNotificationTarget('PIN_ADDED', metadata)).toBe(
      '/dashboard/student/solution-notes/40?versionNo=2&pinId=41'
    );
  });
});
