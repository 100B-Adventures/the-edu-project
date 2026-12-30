import { describe, expect, it } from 'vitest';

import {
  findMentorTeacherId,
  parseAttachments,
  parseHomeReviews,
  parseLessonRequests,
  parseLetters,
  parseLevelTests,
  parseSegments,
} from './backend-extras';

describe('백엔드 04408f2 응답 모양(HM9·FL-35·LV13)', () => {
  it('T-ELM-HM9 후기 항목을 읽고 본문 없는 항목·비배열은 버린다', () => {
    const ok = parseHomeReviews([
      {
        id: 1,
        authorLabel: '학부모',
        gradeLabel: '고2',
        body: '좋아요',
        example: true,
      },
      { id: 2, body: '' },
    ]);
    expect(ok).toEqual([
      {
        id: 1,
        authorLabel: '학부모',
        gradeLabel: '고2',
        body: '좋아요',
        example: true,
      },
    ]);
    expect(parseHomeReviews(null)).toEqual([]);
    expect(parseHomeReviews({ error: 404 })).toEqual([]);
  });
  it('T-ELM-FL35b 초대 코드로 온 신청만 viaInvite (시안 t-requests 의 초대 코드 태그)', () => {
    const rows = parseLessonRequests([
      { id: 1, studentName: 'a', intake: { inviteCode: '4K9Q2X' } },
      { id: 2, studentName: 'b', intake: { inviteCode: '  ' } },
      { id: 3, studentName: 'c' },
    ]);
    expect(rows.map((r) => r.viaInvite)).toEqual([true, false, false]);
  });
  it('T-RQT-4 신청 시각·학년·요일은 서버 값을 그대로 읽고, 없으면 빈 문자열이다', () => {
    const [full, bare] = parseLessonRequests([
      {
        id: 1,
        studentName: 'a',
        createdAt: '2026-12-15T20:14:00',
        intake: { grade: '고2', days: '화·금' },
      },
      { id: 2, studentName: 'b' },
    ]);
    expect([full?.createdAt, full?.grade, full?.days]).toEqual([
      '2026-12-15T20:14:00',
      '고2',
      '화·금',
    ]);
    expect([bare?.createdAt, bare?.grade, bare?.days]).toEqual(['', '', '']);
  });
  it('T-ELM-FL35 선생님 받은 1:1 신청 목록: 학생 이름·메시지·희망 시간', () => {
    const rows = parseLessonRequests([
      {
        id: 5,
        studentName: '김학생',
        message: '신청해요',
        preferredTime: '평일 저녁',
        status: 'PENDING',
      },
      { id: 6, studentName: '이학생', message: 'x', status: 'PENDING' },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.studentName).toBe('김학생');
    expect(rows[1]?.preferredTime).toBeNull();
    expect(parseLessonRequests(undefined)).toEqual([]);
    // 실제 응답은 {items:[…]} 래퍼다(LessonRequestDto.TeacherList).
    expect(
      parseLessonRequests({
        items: [
          { id: 7, studentName: '박학생', message: 'm', status: 'PENDING' },
        ],
      })
    ).toHaveLength(1);
  });
  it('T-ELM-LV13 지난 레벨 테스트 목록 항목', () => {
    const rows = parseLevelTests([
      {
        id: 9,
        takenAt: '2026-11-02T10:00:00',
        status: 'PUBLISHED',
        ready: true,
        resultCode: 'A',
        summary: '요약',
        expectedGrade: 4,
        targetGrade: 2,
      },
      { id: 'bad' },
    ]);
    expect(rows).toEqual([
      {
        id: 9,
        takenAt: '2026-11-02T10:00:00',
        status: 'PUBLISHED',
        ready: true,
        resultCode: 'A',
        summary: '요약',
        expectedGrade: 4,
        targetGrade: 2,
      },
    ]);
  });
});

describe('1:1 신청 대상 찾기(FDD §20 lesson.teacher)', () => {
  it('T-ELM-LT1 공개 강사 목록 Page 에서 대표 멘토 id 를 찾고 없으면 null', () => {
    expect(
      findMentorTeacherId({
        content: [
          { id: 2, name: '다른쌤' },
          { id: 9, name: '조성진' },
        ],
      })
    ).toBe(9);
    expect(findMentorTeacherId({ content: [] })).toBeNull();
    expect(findMentorTeacherId(undefined)).toBeNull();
  });
});

describe('수업노트 판서·링크 읽기(R15-05)', () => {
  it('T-ELM-R1505 attachments 응답을 {boards, links, lessonBoards} 로 읽고 어긋나면 빈 값', () => {
    const ok = parseAttachments({
      boards: [{ id: 1, mediaId: 5, url: 'https://x/a.png', sortNo: 0 }],
      links: [{ id: 2, url: 'https://youtu.be/x', title: '도함수' }],
    });
    expect(ok.boards).toHaveLength(1);
    expect(ok.links[0]).toEqual({
      id: 2,
      url: 'https://youtu.be/x',
      title: '도함수',
    });
    const empty = { boards: [], links: [], lessonBoards: [] };
    expect(parseAttachments(null)).toEqual(empty);
    expect(
      parseAttachments({ boards: 'x', links: 3, lessonBoards: 'y' })
    ).toEqual(empty);
  });

  it('T-ELM-R1505 lessonBoards 는 있으면 순서대로, 옛 서버처럼 없으면 빈 목록', () => {
    const lessonBoards = ['https://x/body.png', 'https://x/a.png'];
    expect(parseAttachments({ lessonBoards })).toEqual({
      boards: [],
      links: [],
      lessonBoards,
    });
    expect(
      parseAttachments({
        boards: [{ id: 1, mediaId: 5, url: 'https://x/a.png', sortNo: 0 }],
        links: [],
      }).lessonBoards
    ).toEqual([]);
  });
});

describe('편지·강의 구간 응답(TD16·PF9·NB-03)', () => {
  it('T-ELM-PF9 편지 쪽: 항목·다음 커서·안 읽은 수, 어긋나면 빈 쪽', () => {
    const page = parseLetters({
      items: [
        {
          id: 1,
          kind: 'LETTER',
          body: '잘했어요',
          teacherName: '조성진',
          createdAt: '2026-12-01T10:00:00',
          readAt: null,
        },
      ],
      nextCursor: 5,
      totalUnread: 2,
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.read).toBe(false);
    expect(page.nextCursor).toBe(5);
    expect(page.totalUnread).toBe(2);
    expect(parseLetters(undefined)).toEqual({
      items: [],
      nextCursor: null,
      totalUnread: 0,
    });
  });
  it('T-ELM-NB03 강의 구간 목록', () => {
    const segs = parseSegments({
      lessonId: 3,
      segments: [
        {
          id: 1,
          sortNo: 0,
          kind: 'VIDEO',
          startSec: 90,
          title: '도함수',
          anchor: null,
        },
      ],
    });
    expect(segs).toEqual([
      {
        id: 1,
        sortNo: 0,
        kind: 'VIDEO',
        startSec: 90,
        title: '도함수',
        anchor: '',
      },
    ]);
    expect(parseSegments(null)).toEqual([]);
  });
});
