/**
 * 동의 안내 글과 그 글의 버전. 글을 바꾸면 version 을 같은 커밋에서 올린다.
 * 서버가 돌려준 noticeVersion 을 되돌려 보내지 않는다(글은 옛것인데 값만 새것이 된다).
 */
export const ALIMTALK_NOTICE = {
  version: '2027-01-v1',
  consentLabel: '학습 알림을 카카오톡으로 받기',
  usage: {
    ROLE_STUDENT: '선생님 핀, 질문 답, 과제, 수업노트',
    ROLE_TEACHER: '학생 질문, 과제 제출, 상담',
  },
  usageSuffix: ' 소식을 카카오톡으로 보낼 때만 써요. 광고는 안 보내요.',
  received: '휴대폰 번호',
  retention: '동의를 끄면 알림용으로 받은 번호를 지워요. 탈퇴하면 모두 지워요.',
  refusal: {
    signup: {
      ROLE_STUDENT: '그래도 가입되고 공부도 똑같이 할 수 있어요.',
      ROLE_TEACHER: '그래도 가입되고 수업도 똑같이 할 수 있어요.',
    },
    mypage: {
      ROLE_STUDENT: '공부는 똑같이 할 수 있어요.',
      ROLE_TEACHER: '수업은 똑같이 할 수 있어요.',
    },
  },
  refusalSuffix: ' 카카오톡 알림만 안 가요.',
} as const;

export type AlimtalkRole = keyof typeof ALIMTALK_NOTICE.usage;
