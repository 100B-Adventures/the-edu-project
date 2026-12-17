import { describe, expect, it } from 'vitest';

import { type TutorialDoneCtaInput, tutorialDoneCta } from './done-cta';

const base: TutorialDoneCtaInput = {
  track: 'FREE',
  hasProgram: false,
  primaryStudyRoomId: null,
  latestRequestStatus: null,
  levelResultId: null,
};

describe('TUT-CTA 튜토리얼 끝 화면 다음 행동 하나 (PRD AC-61j)', () => {
  it('TUT-CTA-1 무료 학생(레벨 테스트 전) = 레벨 테스트 받기, entry=tutorial', () => {
    expect(tutorialDoneCta(base)).toEqual({
      kind: 'LEVEL_START',
      label: '레벨 테스트 받기',
      href: '/level?entry=tutorial',
    });
  });

  it('TUT-CTA-2 이미 레벨 테스트를 마친 무료 학생 = 내 레벨 결과 보기(결과 번호가 주소에 실린다)', () => {
    expect(tutorialDoneCta({ ...base, levelResultId: 41 })).toEqual({
      kind: 'LEVEL_RESULT',
      label: '내 레벨 결과 보기',
      href: '/level?result=41',
    });
  });

  it('TUT-CTA-3 1:1 신청이 승인 전(PENDING)이면 승인 기다리는 방으로 = 대기 화면', () => {
    expect(
      tutorialDoneCta({ ...base, latestRequestStatus: 'PENDING' })
    ).toEqual({
      kind: 'WAITING',
      label: '승인 기다리는 방으로',
      href: '/teachers/jo-sungjin',
    });
  });

  it('TUT-CTA-4 1:1 승인 뒤(트랙 ONE)면 스터디룸 가기 = 1:1 수업 화면(t.lesson)', () => {
    expect(
      tutorialDoneCta({
        ...base,
        track: 'ONE',
        primaryStudyRoomId: 12,
        latestRequestStatus: 'ACCEPTED',
      })
    ).toEqual({
      kind: 'ROOM',
      label: '스터디룸 가기',
      href: '/study-rooms/12/lesson',
    });
  });

  it('TUT-CTA-5 승인됐지만 대표 스터디룸 번호를 못 읽으면 스터디룸 목록으로 간다', () => {
    expect(
      tutorialDoneCta({ ...base, latestRequestStatus: 'ACCEPTED' })
    ).toEqual({
      kind: 'ROOM',
      label: '스터디룸 가기',
      href: '/list/study-rooms',
    });
  });

  it('TUT-CTA-6 58일 결제자(트랙 PAID 또는 프로그램 있음) = 오늘 할 일. 레벨 결과·신청 상태보다 먼저다', () => {
    const paid = tutorialDoneCta({
      ...base,
      track: 'PAID',
      latestRequestStatus: 'PENDING',
      levelResultId: 3,
    });
    expect(paid.label).toBe('오늘 할 일');
    expect(paid.href).toBe('/dashboard/student');
    expect(tutorialDoneCta({ ...base, track: null, hasProgram: true }).kind).toBe(
      'TODAY'
    );
  });

  it('TUT-CTA-7 거절·취소된 신청뿐이면 무료 학생과 같다(승인 기다리는 방으로 아님)', () => {
    expect(
      tutorialDoneCta({ ...base, latestRequestStatus: 'DECLINED' }).kind
    ).toBe('LEVEL_START');
    expect(
      tutorialDoneCta({ ...base, latestRequestStatus: 'CANCELED', levelResultId: 5 })
        .kind
    ).toBe('LEVEL_RESULT');
  });
});
