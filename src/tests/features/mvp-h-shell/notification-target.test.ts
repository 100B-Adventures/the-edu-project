import { domain } from '@/entities/notification/core';
import {
  getNotificationTarget,
  getShellNoticeTarget,
} from '@/entities/notification/core/notification-target';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('T-SHL-N 알림 이동(day.noti)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('스위치가 켜지면 공지 알림은 스터디룸 공지 탭으로 간다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    expect(
      getShellNoticeTarget('STUDY_ROOM', {
        studyRoomId: '7',
        noticeId: '21',
      })
    ).toBe('/study-rooms/7/notice');
  });

  it('스위치가 꺼지면 기존 동작(이동 없음)이다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    expect(
      getShellNoticeTarget('STUDY_ROOM', {
        studyRoomId: '7',
        noticeId: '21',
      })
    ).toBeNull();
  });

  it('스터디룸 id 가 없거나 공지가 아니면 이동하지 않는다(죽은 링크 금지)', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    expect(getShellNoticeTarget('STUDY_ROOM', {})).toBeNull();
    expect(getShellNoticeTarget('STUDY_ROOM', null)).toBeNull();
    expect(getShellNoticeTarget('QNA', { studyRoomId: '7' })).toBeNull();
  });

  it('서버의 STUDY_ROOM messageId 알림은 학생 홈의 받은 것으로 간다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    expect(
      getShellNoticeTarget('STUDY_ROOM', {
        studyRoomId: '7',
        messageId: '33',
      })
    ).toBe('/dashboard/student#received');
  });

  it('실제 알림 DTO 파싱 후에도 messageId 목적지와 라벨을 보존한다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    const parsed = domain.schema.parse({
      id: 1,
      message: '선생님이 한마디 보냈어요',
      category: 'STUDY_ROOM',
      targetMetadata: { studyRoomId: '7', messageId: '33' },
      regDate: '2026-11-25T20:00:00',
      read: false,
    });

    expect(parsed.targetUrl).toBe('/dashboard/student#received');
    expect(parsed.categoryKorean).toBe('선생님 메시지');
    expect(parsed.targetMetadata?.messageId).toBe('33');
  });

  it('T-NOTI-1 핀 알림은 학생의 해당 노트와 핀으로 이동한다', () => {
    const parsed = domain.schema.parse({
      id: 2,
      message: '선생님이 노트에 핀을 남겼어요',
      category: 'PIN_ADDED',
      targetMetadata: { nodeId: '12', pageId: '9', pinId: '41' },
      regDate: '2026-11-26T21:00:00',
      read: false,
    });

    expect(parsed.targetUrl).toBe(
      '/dashboard/student/unit-notes/12?pageId=9&pinId=41'
    );
    expect(parsed.categoryKorean).toBe('노트 핀');
  });

  it('T-NOTI-1 질문·과제는 방과 대상 id가 있으면 정확한 상세로 간다', () => {
    expect(
      getNotificationTarget('QNA', { studyRoomId: '7', qnaId: '11' })
    ).toBe('/study-rooms/7/qna/11');
    expect(
      getNotificationTarget('HOMEWORK', {
        studyRoomId: '7',
        homeworkId: '13',
      })
    ).toBe('/study-rooms/7/homework/13');
  });

  it('producer metadata가 일부 빠지면 카테고리 목록으로 안전하게 폴백한다', () => {
    expect(
      getNotificationTarget('TEACHING_NOTE', { teachingNoteId: '19' })
    ).toBe('/mypage?tab=profile');
    expect(getNotificationTarget('QNA', { studyRoomId: '7' })).toBe(
      '/study-rooms/7/qna'
    );
    expect(getNotificationTarget('HOMEWORK', null)).toBe('/mypage?tab=profile');
    expect(getNotificationTarget('INQUIRY', null)).toBe('/mypage');
    expect(getNotificationTarget('PIN_ADDED', {})).toBe(
      '/dashboard/student/unit-notes'
    );
  });

  it('비어 있거나 특수문자가 있는 id로 죽은 URL을 만들지 않는다', () => {
    const fallback = getNotificationTarget('TEACHING_NOTE', {
      studyRoomId: '7',
      teachingNoteId: 'undefined',
    });
    const encoded = getNotificationTarget('QNA', {
      studyRoomId: 'room/7',
      qnaId: 'question?11',
    });

    expect(fallback).toBe('/study-rooms/7/note');
    expect(fallback).not.toContain('/undefined');
    expect(encoded).toBe('/study-rooms/room%2F7/qna/question%3F11');
  });

  it('핀 query는 존재하는 값만 인코딩해 전달한다', () => {
    expect(
      getNotificationTarget('PIN_ADDED', {
        nodeId: '12',
        pageId: '9/10',
        pinId: '41?x',
      })
    ).toBe('/dashboard/student/unit-notes/12?pageId=9%2F10&pinId=41%3Fx');
    expect(getNotificationTarget('PIN_ADDED', { nodeId: '12' })).toBe(
      '/dashboard/student/unit-notes/12'
    );
  });

  it('T-NOTI-S13 오늘 할 일은 생산자 메타데이터를 파싱하고 학생 홈으로 간다', () => {
    const parsed = domain.schema.parse({
      id: 3,
      message: '오늘 할 일이 남아 있어요.',
      category: 'TODAY_TASK',
      targetMetadata: {
        reminderDate: '2026-11-29',
        dayNo: '17',
        targetPath: '/dashboard/student',
      },
      regDate: '2026-11-29T20:00:00',
      read: false,
    });

    expect(parsed.categoryKorean).toBe('오늘 할 일');
    expect(parsed.targetUrl).toBe('/dashboard/student');
    expect(parsed.targetMetadata?.dayNo).toBe('17');
  });

  it('T-NOTI-S13 커뮤니티 댓글은 공개 노트로 가고 잘못된 대상은 목록으로 폴백한다', () => {
    const parsed = domain.schema.parse({
      id: 4,
      message: '내 공개 노트에 댓글이 달렸어요.',
      category: 'COMMUNITY_COMMENT',
      targetMetadata: {
        targetType: 'PUBLIC_NOTE',
        targetId: '31',
        commentId: '9',
      },
      regDate: '2026-11-29T20:10:00',
      read: false,
    });

    expect(parsed.categoryKorean).toBe('커뮤니티 댓글');
    expect(parsed.targetUrl).toBe('/community/notes/31');
    expect(parsed.targetMetadata?.commentId).toBe('9');
    expect(
      getNotificationTarget('COMMUNITY_COMMENT', {
        targetType: 'OTHER',
        targetId: '31',
      })
    ).toBe('/community');
  });

  it('C1 연결 요청 알림은 targetPath 를 가장 먼저 따른다(학생·자리 없음)', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    const parsed = domain.schema.parse({
      id: 5,
      message: '김도윤 선생님이 수업에 초대했어요',
      category: 'STUDY_ROOM',
      targetMetadata: {
        studyRoomId: '7',
        joinRequestId: '31',
        targetPath: '/dashboard/student',
      },
      regDate: '2027-01-01T20:13:00',
      read: false,
    });
    expect(parsed.targetUrl).toBe('/dashboard/student');
    expect(
      getNotificationTarget('STUDY_ROOM', {
        studyRoomId: '7',
        joinRequestId: '31',
        targetPath: '/dashboard/teacher?inviteStudyRoomId=7',
      })
    ).toBe('/dashboard/teacher?inviteStudyRoomId=7');
  });

  it('joinRequestId 가 없거나 밖으로 나가는 주소면 기존 분기를 따른다', () => {
    expect(
      getNotificationTarget('STUDY_ROOM', {
        studyRoomId: '7',
        targetPath: '/dashboard/student',
      })
    ).toBe('/study-rooms/7/note');
    for (const targetPath of ['//evil.test', 'https://evil.test']) {
      expect(
        getNotificationTarget('STUDY_ROOM', {
          studyRoomId: '7',
          joinRequestId: '31',
          targetPath,
        })
      ).toBe('/study-rooms/7/note');
    }
  });
});
