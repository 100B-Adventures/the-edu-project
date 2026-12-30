const STUDENT_TITLES: Array<[RegExp, string]> = [
  // 시안 notes: 내 노트 목록은 상단 바에 제목이 없다(화면 안에 큰 제목이 있다). 노트 보기(하위 경로)는 아래 규칙으로 '내 노트'.
  [/^\/dashboard\/student\/unit-notes\/?$/, ''],
  // 시안 p58-path·review·perf·t-room·t-lesson: 상단 바 제목이 비어 있다(화면 안에 같은 제목이 있다). p58-day(하루)는 '58일 진행'.
  [/^\/dashboard\/student\/program\/?$/, ''],
  [/^\/dashboard\/student\/results\/?$/, ''],
  [/^\/dashboard\/student\/review\/?$/, ''],
  [/^\/study-rooms\/\d+\/(lesson|note|homework|notice|qna)?\/?$/, ''],
  // 시안 lesson-teacher: 상단 바는 뒤로 + "1:1 수업", 화면 안 큰 제목은 "1:1 수업 신청".
  [/^\/teachers(\/.*)?$/, '1:1 수업'],
  [/^\/community\/notes\/new\/?$/, '공개 노트'],
  [/^\/community(\/.*)?$/, '커뮤니티'],
  [/^\/declarations\/new\/?$/, '커뮤니티'],
  // 시안 solve: 풀이 화면은 자체 머리줄(뒤로·문제 풀이·보기·EXP·타이머)이 있어 상단 바 제목을 비운다.
  [/^\/open-challenge\/\d+(\/.*)?$/, ''],
  [/^\/library(\/.*)?$/, '내 서재'],
  [/^\/checkout\/?$/, '결제'],
  [/^\/pay-done\/?$/, '결제 완료'],
  [/^\/level\/?$/, '58일 레벨 테스트'],
  [/^\/dashboard\/student\/program(\/.*)?$/, '58일 진행'],
  [/^\/dashboard\/student\/results\/?$/, '내 성과'],
  [/^\/dashboard\/student\/look-back\/?$/, '돌아보기'],
  [/^\/dashboard\/student\/(review|wrong-answers)(\/.*)?$/, 'N회독'],
  [/^\/dashboard\/student\/solution-notes(\/.*)?$/, '풀이노트'],
  [/^\/dashboard\/student\/unit-notes(\/.*)?$/, '내 노트'],
  [/^\/study-rooms\/\d+\/lesson(\/.*)?$/, '수업노트'],
  [/^\/study-rooms\/\d+(\/.*)?$/, '교무실'],
  [/^\/dashboard\/qna(\/.*)?$/, '질문'],
  [/^\/mypage(\/.*)?$/, '마이페이지'],
  [/^\/notifications\/?$/, '알림'],
];

const TEACHER_TITLES: Array<[RegExp, string]> = [
  [/^\/dashboard\/teacher\/best\/?$/, '이번 주 베스트'],
  [/^\/community(\/.*)?$/, '커뮤니티'],
  [/^\/dashboard\/teacher\/students\/\d+(\/.*)?$/, '학생 상세'],
  [/^\/dashboard\/teacher\/my\/?$/, '마이페이지'],
  [/^\/dashboard\/teacher\/profile\/?$/, '내 프로필'],
  [/^\/notifications\/?$/, '알림'],
  [/^\/dashboard\/teacher\/requests\/?$/, '선생님 홈'],
  [/^\/study-rooms\/\d+\/lesson(\/.*)?$/, '수업노트'],
  // 시안 t-room: 교무실 방 탭(강의·과제·공지·질문)은 학생 쪽처럼 상단 바 제목을 비운다(390 은 로고 머리).
  [/^\/study-rooms\/\d+(\/(note|homework|notice|qna))?\/?$/, ''],
  [/^\/study-rooms\/\d+(\/.*)?$/, '교무실'],
];

/** 앱 틀 상단 바 제목. 역할별 규칙에 없으면 홈 이름을 쓴다. */
export const shellTitleForPath = (
  pathname: string,
  role: 'ROLE_STUDENT' | 'ROLE_TEACHER'
): string => {
  const table = role === 'ROLE_TEACHER' ? TEACHER_TITLES : STUDENT_TITLES;
  const matched = table.find(([pattern]) => pattern.test(pathname));
  if (matched) return matched[1];
  // 학생 홈(내 학습)은 시안 today.html 처럼 상단 바 제목을 비운다(화면 안에 같은 제목이 있다).
  return role === 'ROLE_TEACHER' ? '학생 현황' : '';
};
