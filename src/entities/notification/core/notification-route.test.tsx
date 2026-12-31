import StudentUnitNoteRoomPage from '@/app/(private)/dashboard/student/unit-notes/[nodeId]/page';
import {
  type NotificationTargetMetadata,
  getNotificationTarget,
} from '@/entities/notification/core/notification-target';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// 알림이 보내는 주소와 그 주소를 받는 화면을 함께 본다. 한쪽 이름만 바꾸면 여기서 깨진다.
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
}));
vi.mock('@/features/unit-note/components/odokgong/note-viewer', () => ({
  NoteViewer: () => null,
}));
vi.mock('@/features/unit-note/components/unit-note-room', () => ({
  UnitNoteRoom: () => null,
}));

/** 주소의 경로 조각이 src/app 의 화면 파일과 맞는지(괄호 묶음 폴더는 주소에 없다). */
const hasPage = (dir: string, segments: string[]): boolean => {
  const entries = readdirSync(dir, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory()
  );
  const inGroups = entries
    .filter((entry) => entry.name.startsWith('('))
    .some((entry) => hasPage(join(dir, entry.name), segments));
  if (inGroups) return true;
  const [head, ...rest] = segments;
  if (head === undefined) return existsSync(join(dir, 'page.tsx'));
  return entries
    .filter((entry) => entry.name === head || entry.name.startsWith('['))
    .some((entry) => hasPage(join(dir, entry.name), rest));
};

const CASES: [string, NotificationTargetMetadata][] = [
  ['TEACHING_NOTE', { studyRoomId: '7', teachingNoteId: '11' }],
  ['STUDY_ROOM', { studyRoomId: '7', noticeId: '3' }],
  ['STUDY_ROOM', { studyRoomId: '7', messageId: '3' }],
  ['STUDY_ROOM', { publicNoteId: '29' }],
  ['QNA', { studyRoomId: '7', qnaId: '13' }],
  ['HOMEWORK', { studyRoomId: '7', homeworkId: '17' }],
  ['COLUMN_ARTICLE', { articleId: '19' }],
  ['INQUIRY', { inquiryId: '23' }],
  ['PIN_ADDED', { nodeId: '31', pageId: '37', pinId: '41' }],
  ['SOLUTION_COMMENT', { solutionNoteId: '43' }],
  ['TODAY_TASK', {}],
  ['COMMUNITY_COMMENT', { targetType: 'PUBLIC_NOTE', targetId: '47' }],
  ['LESSON_REQUEST', { requestId: '5' }],
  ['LESSON_REQUEST', { requestId: '5', targetPath: '/teachers' }],
  ['TUTORIAL_DONE', { studentId: '5' }],
];

describe('알림 주소와 받는 화면', () => {
  it.each(CASES)(
    'T-NOTI-ROUTE %s 의 목적지에 화면이 있다',
    (category, data) => {
      const target = getNotificationTarget(category, data)!;
      const path = new URL(target, 'http://x').pathname;
      expect(
        hasPage(resolve(__dirname, '../../../app'), path.split('/').slice(1))
      ).toBe(true);
    }
  );

  it('T-NOTI-PIN 핀 알림 주소를 받는 화면이 그 쪽과 그 핀을 읽는다(옛 알림도 metadata 로 같다)', async () => {
    const url = new URL(
      getNotificationTarget('PIN_ADDED', {
        nodeId: '31',
        pageId: '37',
        pinId: '41',
      })!,
      'http://x'
    );
    const element = await StudentUnitNoteRoomPage({
      params: Promise.resolve({ nodeId: url.pathname.split('/').pop()! }),
      searchParams: Promise.resolve(Object.fromEntries(url.searchParams)),
    });
    expect(element.props).toMatchObject({
      nodeId: 31,
      initialPageId: 37,
      initialPinId: 41,
    });
  });
});
