import type { StudentTrack } from '@/entities/shell';
import { PRIVATE } from '@/shared/constants';

import { SHELL_CAPABILITIES, type ShellCapability } from './shell-capabilities';

export type NavIconName =
  | 'learn'
  | 'room'
  | 'notes'
  | 'review'
  | 'growth'
  | 'program'
  | 'students'
  | 'lesson'
  | 'best'
  | 'community'
  | 'my'
  | 'more'
  | 'home'
  | 'ebook'
  | 'level'
  | 'login';

/** failed = 또 못 불렀다. href 가 없으면 불러왔지만 수업이 없다. */
export type RetryResult = { failed: boolean; href: string | null };

export type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: NavIconName;
  /** 이 경로(정규식)에 있으면 눌린 항목이다. */
  match: RegExp;
  /** 하단 탭에서만 쓰는 짧은 이름(없으면 label). */
  tabLabel?: string;
  /** 갈 곳을 아직 불러오는 중인 칸. 자리만 잡고 누르지 않는다(하단 탭). */
  pending?: boolean;
  /** 불러오기에 실패한 칸. 다시 불러와 갈 주소를 돌려주고, 또 실패하면 null. */
  retry?: () => Promise<RetryResult>;
  /** 'more' 이면 사이드바에서 '더 보기' 소제목 아래에 모인다(시안 _shell.js NAV 의 '더 보기' 줄). */
  group?: 'more';
};

export type ShellNav = {
  sidebar: NavItem[];
  tabs: NavItem[];
  /** 사이드바 맨 아래 한 칸(시안 nav.bot: 마이페이지). */
  footer: NavItem;
};

type NavContext = {
  role: 'ROLE_STUDENT' | 'ROLE_TEACHER';
  track?: StudentTrack;
  /** 학생 대표 방, 선생님 첫 방. 없으면 방 항목을 그리지 않는다(N-1 규칙). */
  roomId?: number | null;
  /** 선생님 수업 목록을 아직 불러오는 중. 하단 탭은 방 칸 자리를 미리 잡는다. */
  roomPending?: boolean;
  /** 조각 1 스위치. 끄면 N회독이 틀에서 빠진다. */
  sliceOneEnabled: boolean;
  capabilities?: Record<ShellCapability, boolean>;
};

const item = (
  key: string,
  label: string,
  href: string,
  icon: NavIconName,
  match: RegExp,
  tabLabel?: string
): NavItem => ({ key, label, href, icon, match, tabLabel });

const STUDENT_HOME = item(
  'home',
  '내 학습',
  PRIVATE.DASHBOARD.STUDENT,
  'learn',
  // 시안 solve.html: 문제 풀이·백지 다시 풀기·풀이노트(제출한 풀이 상세)는 '내 학습' 이 강조된다(QA C-7, 디자인 QA C3).
  /^(?:\/dashboard\/student(?:\/?$|\/review\/blank\/|\/solution-notes\/\d+\/?$)|\/open-challenge\/\d+\/?$)/,
  '내 학습'
);
const NOTES = item(
  'notes',
  '내 노트',
  PRIVATE.DASHBOARD.UNIT_NOTES,
  'notes',
  /^\/dashboard\/student\/(unit-notes|solution-notes(?!\/\d+\/?$))(\/.*)?$/,
  '노트'
);
const REVIEW = item(
  'review',
  'N회독',
  PRIVATE.DASHBOARD.STUDENT_REVIEW,
  'review',
  /^\/dashboard\/student\/(review(?!\/blank\/)|wrong-answers)(\/.*)?$/
);
const GROWTH = item(
  'growth',
  '내 성과',
  PRIVATE.LEARNING.INDEX,
  'growth',
  /^(?:\/learning|\/dashboard\/student\/(?:results|look-back))\/?$/,
  '성과'
);
const LEVEL_TEST: NavItem = {
  ...item(
    'level-test',
    '레벨 테스트',
    '/level',
    'level',
    // 시안 checkout.html·pay-done.html cur:'level' — 결제와 결제 완료에서는 '레벨 테스트' 가 켜진다.
    /^\/(level(\/.*)?|checkout\/?|pay-done\/?)$/
  ),
  group: 'more',
};
const EBOOK: NavItem = {
  // '전자책' 은 서재로 가므로 누른 메뉴가 서재에서 켜진다(시안은 cur:'notes', 컨트롤러 결정 2026-12-28).
  ...item('ebook', '전자책', '/library', 'ebook', /^\/(library|ebook)(\/.*)?$/),
  group: 'more',
};
const MYPAGE_ITEM = item(
  'mypage',
  '마이페이지',
  PRIVATE.MYPAGE,
  'my',
  /^\/mypage(\/.*)?$/
);

/** 시안 lesson-teacher.html cur:'t-lesson' — 1:1 수업 신청(/teachers/..)에서는 스터디룸이 켜진다. */
const LESSON_APPLY = '\\/teachers\\/[^/]+\\/?';

const roomItem = (
  label: string,
  roomId: number,
  href: string = PRIVATE.ROOM.DETAIL(roomId),
  match: RegExp = /^\/study-rooms\/\d+(\/.*)?$/
): NavItem => item('room', label, href, 'room', match);

/**
 * 역할·트랙별 사이드바와 하단 탭(FDD §5.1 표, 시안 _shell.js NAV 와 이름·순서 1:1).
 * 능력이 false 인 항목은 만들지 않는다. 조각 3 전에는 PAID 가 오지 않으므로 program 은 그리지 않는다.
 */
export const buildShellNav = ({
  role,
  track = 'FREE',
  roomId,
  roomPending = false,
  sliceOneEnabled,
  capabilities = SHELL_CAPABILITIES,
}: NavContext): ShellNav => {
  if (role === 'ROLE_TEACHER') {
    const students = item(
      'students',
      '학생 현황',
      PRIVATE.DASHBOARD.TEACHER,
      'students',
      /^\/dashboard\/teacher(\/students(\/.*)?)?\/?$/,
      '학생'
    );
    // 선생님의 '교무실' 과 '수업노트' 가 동시에 눌린 모양으로 보이던 결함(6회차 QA): 수업노트(/lesson) 경로는 교무실 줄이 맡지 않는다.
    const office = roomId
      ? item(
          'room',
          '교무실',
          PRIVATE.ROOM.DETAIL(roomId),
          'room',
          /^\/study-rooms\/\d+(?!\/lesson(\/|$))(\/.*)?$/
        )
      : null;
    const lesson =
      roomId && sliceOneEnabled
        ? item(
            'lesson',
            '수업노트',
            PRIVATE.ROOM.LESSON(roomId),
            'lesson',
            /^\/study-rooms\/\d+\/lesson(\/.*)?$/
          )
        : null;
    const best = capabilities.bestNotes
      ? item(
          'best',
          '이번 주 베스트',
          '/dashboard/teacher/best',
          'best',
          /^\/dashboard\/teacher\/best\/?$/,
          '베스트'
        )
      : null;
    const my = item(
      'my',
      '마이페이지',
      PRIVATE.DASHBOARD.TEACHER_MY,
      'my',
      /^\/dashboard\/teacher\/my\/?$/,
      '마이'
    );
    const profile = item(
      'profile',
      '내 프로필',
      '/dashboard/teacher/profile',
      'my',
      /^\/dashboard\/teacher\/profile\/?$/,
      '프로필'
    );
    // 시안 3.1.9 _shell.js NAV.teacher.items 첫 칸: ['t-requests','home','선생님 홈'] (FL-33).
    const requests = item(
      'requests',
      '선생님 홈',
      '/dashboard/teacher/requests',
      'home',
      /^\/dashboard\/teacher\/requests\/?$/,
      '신청'
    );
    const core = [requests, profile, students, office, lesson, best].filter(
      (value): value is NavItem => value !== null
    );
    // 시안 3.1.9 _shell.js NAV.teacher.tabs 5칸(D-155, R12 F05): 홈(1:1 신청)·학생·교무실·수업노트·프로필.
    // 베스트·마이는 사이드바(footer 포함)에서만 간다. 7칸이면 390 폭에서 글자가 붙는다.
    const homeTab: NavItem = { ...requests, tabLabel: '홈' };
    // 불러오는 동안에도 칸 수가 같게 방 칸 두 자리를 잡는다. 수업이 없으면 불러온 뒤 빠진다.
    const waiting = (key: string, label: string, icon: NavIconName) => ({
      ...item(key, label, PRIVATE.DASHBOARD.TEACHER, icon, /(?!)/),
      pending: true,
    });
    const officeTab =
      office ?? (roomPending ? waiting('room', '교무실', 'room') : null);
    const lessonTab =
      lesson ??
      (roomPending && sliceOneEnabled
        ? waiting('lesson', '수업노트', 'lesson')
        : null);
    const tabs = [homeTab, students, officeTab, lessonTab, profile].filter(
      (value): value is NavItem => value !== null
    );
    // D-154: 커뮤니티는 대시보드 사이드바에서 뺐다. 공개 GNB 로 간다.
    return { sidebar: core, tabs, footer: my };
  }

  // 시안 _shell.js: 1:1·무료 학생의 '스터디룸' 은 수업노트 화면(t-lesson)으로, 58일 학생의 '교무실' 은 교무실(t-room)으로 간다(FDD §5.1).
  // 무료 학생에게는 방이 없어 방 id 와 상관없이 무료 스터디룸 화면으로 간다(FDD LS9). 58일 학생은 이름이 '교무실' 이다(대조표 #60).
  const room =
    track === 'FREE'
      ? item(
          'room',
          '스터디룸',
          PRIVATE.DASHBOARD.STUDENT_ROOM,
          'room',
          new RegExp(`^(?:\\/dashboard\\/student\\/room\\/?|${LESSON_APPLY})$`)
        )
      : roomId
        ? roomItem(
            track === 'PAID' ? '교무실' : '스터디룸',
            roomId,
            track === 'PAID' ? undefined : PRIVATE.ROOM.LESSON(roomId),
            track === 'ONE'
              ? new RegExp(
                  `^(?:\\/study-rooms\\/\\d+(\\/.*)?|${LESSON_APPLY})$`
                )
              : undefined
          )
        : null;
  const programItem =
    track === 'PAID' && capabilities.program
      ? item(
          'program',
          '58일 진행',
          '/dashboard/student/program',
          'program',
          /^\/dashboard\/student\/program(\/.*)?$/,
          '58일'
        )
      : null;
  const levelItem =
    track === 'FREE' && capabilities.levelTest
      ? item('level', '레벨 테스트', '/level', 'program', /^\/level\/?$/)
      : null;
  const review = sliceOneEnabled ? REVIEW : null;
  const sidebar = [
    STUDENT_HOME,
    programItem,
    room,
    NOTES,
    review,
    GROWTH,
    capabilities.levelTest ? LEVEL_TEST : null,
    capabilities.ebookLibrary ? EBOOK : null,
  ].filter((value): value is NavItem => value !== null);

  // 하단 탭: FREE 는 방 탭이 없고(레벨 테스트 탭은 조각 3 전까지 그리지 않음), ONE 은 스터디룸, PAID 는 교무실.
  const roomTab = track === 'PAID' ? roomItem('교무실', roomId ?? 0) : room;
  // 시안 _shell.js: FREE 탭은 내 학습·노트·N회독·성과·레벨 테스트 순, PAID 는 내 학습·58일·교무실·노트·N회독.
  const tabs = [
    STUDENT_HOME,
    track === 'PAID' ? programItem : null,
    track === 'FREE' || !roomId ? null : roomTab,
    NOTES,
    review,
    GROWTH,
    track === 'FREE' ? levelItem : null,
  ]
    .filter((value): value is NavItem => value !== null)
    .slice(0, 5);

  return { sidebar, tabs, footer: MYPAGE_ITEM };
};
