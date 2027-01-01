import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export type NotificationTargetMetadata = {
  qnaId?: string;
  studyRoomId?: string;
  teachingNoteId?: string;
  homeworkId?: string;
  noticeId?: string;
  messageId?: string;
  articleId?: string;
  inquiryId?: string;
  pageId?: string;
  nodeId?: string;
  pinId?: string;
  solutionNoteId?: string;
  versionNo?: string;
  reminderDate?: string;
  requestId?: string;
  /** 수업 초대(연결 요청) 알림. 있으면 서버가 준 targetPath 를 따른다. */
  joinRequestId?: string;
  studentId?: string;
  dayNo?: string;
  targetPath?: string;
  targetType?: string;
  targetId?: string;
  commentId?: string;
  publicNoteId?: string;
} | null;

const queryValue = (value?: string): string | null => {
  const normalized = value?.trim();
  if (!normalized || /^(undefined|null|nan)$/i.test(normalized)) return null;
  return normalized;
};

const pathSegment = (value?: string): string | null => {
  const normalized = queryValue(value);
  return normalized ? encodeURIComponent(normalized) : null;
};

/** 서버가 준 이동 주소는 우리 사이트 안의 경로만 따른다. */
const internalPath = (value?: string): string | null =>
  value?.startsWith('/') && !value.startsWith('//') ? value : null;

/** 학생 홈 '받은 것' 구역(선생님 한마디 카드가 있는 자리). 이미 그 화면이어도 hash 이동으로 스크롤된다. */
export const RECEIVED_SECTION_TARGET = '/dashboard/student#received';

/**
 * 오독공 셸 전용 알림 이동 규칙(day.noti).
 * 공지 알림은 스터디룸 공지 탭으로 보낸다.
 * 목적지를 알 수 없으면 null(이동 없음, 죽은 링크를 만들지 않는다).
 */
export const getShellNoticeTarget = (
  category: string,
  metadata: NotificationTargetMetadata
): string | null => {
  if (!isMvpHShellEnabled()) return null;
  if (category !== 'STUDY_ROOM') return null;
  const studyRoomId = pathSegment(metadata?.studyRoomId);
  if (!studyRoomId) return null;
  if (pathSegment(metadata?.noticeId)) {
    return `/study-rooms/${studyRoomId}/notice`;
  }
  if (pathSegment(metadata?.messageId)) return RECEIVED_SECTION_TARGET;
  return null;
};

/**
 * 알림 카테고리별 실제 화면 목적지를 계산한다.
 * 상세 화면에 필요한 metadata가 모자라면 안전한 목록으로 이동한다.
 */
export const getNotificationTarget = (
  category: string,
  metadata: NotificationTargetMetadata
): string | null => {
  const studyRoomId = pathSegment(metadata?.studyRoomId);

  switch (category) {
    case 'TEACHING_NOTE': {
      const teachingNoteId = pathSegment(metadata?.teachingNoteId);
      if (studyRoomId && teachingNoteId) {
        return `/study-rooms/${studyRoomId}/note/${teachingNoteId}`;
      }
      return studyRoomId
        ? `/study-rooms/${studyRoomId}/note`
        : '/mypage?tab=profile';
    }
    case 'STUDY_ROOM': {
      // 연결 요청 알림(A8): 학생은 받은 요청 카드, 선생님은 학생 현황(자리 없음이면 초대 창)으로 간다.
      if (queryValue(metadata?.joinRequestId)) {
        const joinPath = internalPath(metadata?.targetPath);
        if (joinPath) return joinPath;
      }
      const publicNoteId = pathSegment(metadata?.publicNoteId);
      if (publicNoteId) return `/community/notes/${publicNoteId}`;
      return (
        getShellNoticeTarget(category, metadata) ??
        (studyRoomId
          ? `/study-rooms/${studyRoomId}/note`
          : '/mypage?tab=profile')
      );
    }
    case 'QNA': {
      const qnaId = pathSegment(metadata?.qnaId);
      if (studyRoomId && qnaId) {
        return `/study-rooms/${studyRoomId}/qna/${qnaId}`;
      }
      return studyRoomId
        ? `/study-rooms/${studyRoomId}/qna`
        : '/mypage?tab=profile';
    }
    case 'HOMEWORK': {
      const homeworkId = pathSegment(metadata?.homeworkId);
      if (studyRoomId && homeworkId) {
        return `/study-rooms/${studyRoomId}/homework/${homeworkId}`;
      }
      return studyRoomId
        ? `/study-rooms/${studyRoomId}/homework`
        : '/mypage?tab=profile';
    }
    case 'COLUMN_ARTICLE': {
      const articleId = pathSegment(metadata?.articleId);
      return articleId ? `/community/column/${articleId}` : '/community/column';
    }
    case 'INQUIRY': {
      const inquiryId = pathSegment(metadata?.inquiryId);
      return inquiryId ? `/inquiry/${inquiryId}` : '/mypage';
    }
    case 'PIN_ADDED': {
      // 풀이노트 핀은 solutionNoteId 를 싣는다. 없으면(개념노트·옛 알림) 아래 개념노트 규칙을 따른다.
      const pinnedNote = pathSegment(metadata?.solutionNoteId);
      if (pinnedNote) {
        const target = new URLSearchParams();
        const versionNo = queryValue(metadata?.versionNo);
        const solutionPinId = queryValue(metadata?.pinId);
        if (versionNo) target.set('versionNo', versionNo);
        if (solutionPinId) target.set('pinId', solutionPinId);
        const search = target.toString();
        return `/dashboard/student/solution-notes/${pinnedNote}${search ? `?${search}` : ''}`;
      }
      const nodeId = pathSegment(metadata?.nodeId);
      if (!nodeId) return '/dashboard/student/unit-notes';

      const query = new URLSearchParams();
      const pageId = queryValue(metadata?.pageId);
      const pinId = queryValue(metadata?.pinId);
      if (pageId) query.set('pageId', pageId);
      if (pinId) query.set('pinId', pinId);

      const suffix = query.toString();
      return `/dashboard/student/unit-notes/${nodeId}${suffix ? `?${suffix}` : ''}`;
    }
    case 'SOLUTION_COMMENT': {
      const solutionNoteId = pathSegment(metadata?.solutionNoteId);
      return solutionNoteId
        ? `/dashboard/student/solution-notes/${solutionNoteId}`
        : '/dashboard/student';
    }
    case 'TODAY_TASK':
      return '/dashboard/student';
    case 'COMMUNITY_COMMENT': {
      const publicNoteId = pathSegment(metadata?.targetId);
      return metadata?.targetType === 'PUBLIC_NOTE' && publicNoteId
        ? `/community/notes/${publicNoteId}`
        : '/community';
    }
    // M91 시안: 1:1 신청·튜토리얼 마침 알림은 선생님 홈(t.requests) 신청 카드로 간다.
    case 'LESSON_REQUEST':
      // 학생에게 가는 승인·거절 알림(M92)은 서버가 targetPath 로 신청 화면을 준다. 없으면 선생님 홈이다.
      return (
        internalPath(metadata?.targetPath) ?? '/dashboard/teacher/requests'
      );
    case 'TUTORIAL_DONE':
      return '/dashboard/teacher/requests';
    case 'NOTICE':
    case 'SYSTEM':
    default:
      return null;
  }
};
