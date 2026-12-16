import { shellKeys } from '@/entities/shell';
import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { shellTitleForPath } from '@/features/app-shell/model/shell-title';
import { pickTodayAction } from '@/features/today/model/pick-today-action';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('T-SHL-A 앱 셸 계약', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('T-SHL-A1 명시 스위치와 preview 기본값만 셸을 연다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    expect(isMvpHShellEnabled()).toBe(true);

    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    expect(isMvpHShellEnabled()).toBe(false);

    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', '');
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'preview');
    expect(isMvpHShellEnabled()).toBe(true);

    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    expect(isMvpHShellEnabled()).toBe(false);
  });

  it('T-SHL-A2 조각 1이 꺼지면 새 수업노트와 N회독 죽은 링크가 없다', () => {
    const student = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'ONE',
      roomId: 7,
      sliceOneEnabled: false,
    });
    const teacher = buildShellNav({
      role: 'ROLE_TEACHER',
      roomId: 7,
      sliceOneEnabled: false,
    });

    expect(student.sidebar.map(({ key }) => key)).not.toContain('review');
    expect(teacher.sidebar.map(({ key }) => key)).not.toContain('lesson');
    expect(student.sidebar.map(({ key }) => key)).toEqual([
      'home',
      'room',
      'notes',
      'growth',
      // D-154: 커뮤니티는 대시보드 사이드바에서 뺐다(공개 GNB 로 간다).
      'level-test',
      'ebook',
    ]);
  });

  it('T-SHL-A3 조각 1이 켜지면 역할별 메뉴와 현재 화면 제목을 잇는다', () => {
    const student = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'ONE',
      roomId: 7,
      sliceOneEnabled: true,
    });
    const teacher = buildShellNav({
      role: 'ROLE_TEACHER',
      roomId: 7,
      sliceOneEnabled: true,
    });

    expect(student.sidebar.map(({ key }) => key)).toContain('review');
    expect(teacher.sidebar.map(({ key }) => key)).toContain('lesson');
    expect(
      shellTitleForPath('/dashboard/student/unit-notes/10', 'ROLE_STUDENT')
    ).toBe('내 노트');
    expect(
      shellTitleForPath('/dashboard/teacher/students/5', 'ROLE_TEACHER')
    ).toBe('학생 상세');
  });

  it('T-SHL-A3b 학생 메뉴는 시안 _shell.js 순서(내 학습·방·노트·N회독·성과 / 더 보기: 레벨 테스트·전자책)와 마이페이지 칸을 갖고, 58일은 방 이름이 교무실이다', () => {
    const one = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'ONE',
      roomId: 7,
      sliceOneEnabled: true,
    });
    expect(one.sidebar.map(({ label }) => label)).toEqual([
      '내 학습',
      '스터디룸',
      '내 노트',
      'N회독',
      '내 성과',
      '레벨 테스트',
      '전자책',
    ]);
    expect(
      one.sidebar
        .filter(({ group }) => group === 'more')
        .map(({ href }) => href)
    ).toEqual(['/level', '/library']);
    expect(one.footer).toMatchObject({ label: '마이페이지', href: '/mypage' });

    const paid = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'PAID',
      roomId: 7,
      sliceOneEnabled: true,
    });
    expect(paid.sidebar.map(({ label }) => label).slice(0, 3)).toEqual([
      '내 학습',
      '58일 진행',
      '교무실',
    ]);
  });

  it('T-SHL-A4 역할이 다른 공지 조회는 캐시를 공유하지 않는다', () => {
    expect(shellKeys.notices('student', 7)).not.toEqual(
      shellKeys.notices('teacher', 7)
    );
  });

  it('T-SHL-A5 셸 OFF의 homework 상세는 기존 중첩 layout을 먼저 사용한다', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/app/(private)/study-rooms/[id]/layout.tsx'),
      'utf8'
    );
    const offGuard = source.indexOf(
      'if (!isMvpHShellEnabled() && isHomeworkRoute)'
    );
    expect(offGuard).toBeGreaterThan(-1);
    expect(offGuard).toBeLessThan(source.indexOf('if (isDetailPage)'));
  });

  it('T-SHL-A6 셸 CSS와 메시지 모델이 기능 경계에 있다', () => {
    const globals = readFileSync(
      join(process.cwd(), 'src/styles/globals.css'),
      'utf8'
    );
    const quickMessage = readFileSync(
      join(
        process.cwd(),
        'src/features/teaching-lesson/components/student-detail/quick-message.tsx'
      ),
      'utf8'
    );
    expect(globals).toContain("@import './mvp-h-shell.css'");
    expect(globals).not.toContain('data-odok-shell');
    // 시안 t-student 에는 보낸 피드백 목록이 없어 messageText 를 쓰지 않는다(DD-14). 빠른 피드백 보내기만 남긴다.
    expect(quickMessage).not.toContain("messageText } from '@/entities/shell'");
    expect(quickMessage).not.toContain('@/features/today');
  });

  it('T-SHL-A7 404, 학부모 공지, 보상 숫자가 shell 계약을 따른다', () => {
    const notFound = readFileSync(
      join(process.cwd(), 'src/app/not-found.tsx'),
      'utf8'
    );
    const noticePage = readFileSync(
      join(
        process.cwd(),
        'src/features/study-rooms/components/office/notice-page.tsx'
      ),
      'utf8'
    );
    const performance = readFileSync(
      join(
        process.cwd(),
        'src/features/performance/components/performance-page.tsx'
      ),
      'utf8'
    );
    expect(notFound).toContain('isMvpHShellEnabled');
    expect(noticePage).toContain('status="forbidden"');
    expect(performance).toContain('useAppPolicyQuery');
    expect(performance).toContain('scoreTable.solutionReviseExp');
  });

  it('T-SHL-A8 사이드바와 하단 내비 글자 크기는 MVP-H 셸 토큰만 쓴다', () => {
    const sidebar = readFileSync(
      join(process.cwd(), 'src/features/app-shell/components/app-sidebar.tsx'),
      'utf8'
    );
    const tabBar = readFileSync(
      join(process.cwd(), 'src/features/app-shell/components/app-tab-bar.tsx'),
      'utf8'
    );
    const shellCss = readFileSync(
      join(process.cwd(), 'src/styles/mvp-h-shell.css'),
      'utf8'
    );

    expect(sidebar).toContain('text-odok-menu');
    expect(sidebar).toContain('gap-odok-sidebar-gap');
    expect(sidebar).toContain('py-odok-sidebar-pad-y');
    expect(sidebar).not.toContain('text-[0.96875rem]');
    expect(sidebar).not.toContain('gap-content-gap');
    expect(tabBar).toContain('text-odok-tab');
    expect(tabBar).toContain('data-odok-tab-label');
    expect(tabBar).not.toContain('text-ui-compact');
    expect(shellCss).toContain('--text-odok-tab: 13px');
    expect(shellCss).toContain('--spacing-odok-sidebar-gap: 12px');
    expect(shellCss).toContain('--spacing-odok-sidebar-pad-y: 24px');
    expect(shellCss).toContain('[data-odok-tab-label]');
  });
});

describe('T-SHL-B 오늘 한 가지 계약', () => {
  it('T-SHL-B1 선생님 할 일을 복습과 오늘 문제보다 먼저 고른다', () => {
    const action = pickTodayAction({
      todos: [
        {
          id: 3,
          title: '함수 과제',
          status: 'TODO',
          assignerRole: 'TEACHER',
          weekOf: '2026-11-23',
        },
      ],
      reviewDueCount: 2,
      firstProblem: { challengeId: 9, reason: '오늘의 추천' },
    });

    expect(action).toMatchObject({
      kind: 'TODO',
      cta: { todoId: 3 },
    });
  });

  it('T-SHL-B2 할 것이 없으면 질책 없이 N회독 다음 행동을 준다', () => {
    const action = pickTodayAction({
      todos: [],
      reviewDueCount: 0,
      firstProblem: null,
    });

    expect(action.kind).toBe('EMPTY');
    expect(action.title).not.toMatch(/밀림|놓침|실패/);
    expect(action.cta.href).toBe('/dashboard/student/review');
  });

  it('T-SHL-B3 오늘의 문제를 고르면 실제 풀이 주소로 진입한다', () => {
    const action = pickTodayAction({
      todos: [],
      reviewEnabled: false,
      reviewDueCount: 0,
      firstProblem: { challengeId: 9, reason: '오늘의 추천' },
    });

    expect(action).toMatchObject({
      kind: 'PROBLEM',
      cta: { label: '풀어보기', href: '/open-challenge/9' },
    });
  });

  it('T-SHL-A12 조각 1이 꺼지면 N회독 대신 살아 있는 내 노트 행동을 준다', () => {
    const action = pickTodayAction({
      todos: [],
      reviewEnabled: false,
      reviewDueCount: 3,
      firstProblem: null,
    });

    expect(action.kind).toBe('EMPTY');
    expect(action.cta).toEqual({
      label: '내 노트 보기',
      href: '/dashboard/student/unit-notes',
    });
  });
});
