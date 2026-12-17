import { PRIVATE, PUBLIC } from '@/shared/constants';

/**
 * 튜토리얼 끝 화면의 다음 행동 하나(PRD AC-61j). 입구 유형·1:1 승인 상태·레벨 테스트 완료 상태로 갈린다.
 * 58일 결제자 = 오늘 할 일 / 1:1 승인 뒤 = 스터디룸 가기(시안 t.lesson = 1:1 수업 화면) / 1:1 승인 전 = 승인 기다리는 방으로 /
 * 그 밖의 무료 학생 = 레벨 테스트 받기, 이미 레벨 테스트를 마쳤으면 내 레벨 결과 보기.
 */
export type TutorialDoneCtaInput = {
  /** 서버 학생 트랙(N1). 읽지 못했으면 null. */
  track: 'FREE' | 'ONE' | 'PAID' | null;
  /** 58일 프로그램을 가진 학생인가(트랙을 못 읽었을 때의 보조 근거). */
  hasProgram: boolean;
  /** 1:1 승인 뒤 갈 대표 스터디룸. */
  primaryStudyRoomId: number | null;
  /** 내가 보낸 가장 최근 1:1 신청 상태(PENDING·ACCEPTED·DECLINED·CANCELED). 없으면 null. */
  latestRequestStatus: string | null;
  /** 결과가 나온 가장 최근 레벨 테스트 번호. 없으면 null. */
  levelResultId: number | null;
};

export type TutorialDoneCta = {
  kind: 'TODAY' | 'ROOM' | 'WAITING' | 'LEVEL_RESULT' | 'LEVEL_START';
  label: string;
  href: string;
};

export const tutorialDoneCta = ({
  track,
  hasProgram,
  primaryStudyRoomId,
  latestRequestStatus,
  levelResultId,
}: TutorialDoneCtaInput): TutorialDoneCta => {
  if (track === 'PAID' || hasProgram) {
    return {
      kind: 'TODAY',
      label: '오늘 할 일',
      href: PRIVATE.DASHBOARD.STUDENT,
    };
  }
  if (track === 'ONE' || latestRequestStatus === 'ACCEPTED') {
    return primaryStudyRoomId !== null
      ? {
          kind: 'ROOM',
          label: '스터디룸 가기',
          href: PRIVATE.ROOM.LESSON(primaryStudyRoomId),
        }
      : { kind: 'ROOM', label: '스터디룸 가기', href: PUBLIC.CORE.LIST.STUDY_ROOMS };
  }
  if (latestRequestStatus === 'PENDING') {
    return {
      kind: 'WAITING',
      label: '승인 기다리는 방으로',
      href: PUBLIC.TEACHERS.DETAIL,
    };
  }
  if (levelResultId !== null) {
    return {
      kind: 'LEVEL_RESULT',
      label: '내 레벨 결과 보기',
      href: `/level?result=${levelResultId}`,
    };
  }
  return {
    kind: 'LEVEL_START',
    label: '레벨 테스트 받기',
    href: '/level?entry=tutorial',
  };
};
