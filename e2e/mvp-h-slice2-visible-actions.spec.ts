import { type Page, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { okBody } from './helpers/api-mock';
import { setAuthCookie } from './helpers/auth-mock';

const phase = process.env.MVP_H_EVIDENCE_PHASE === 'off' ? 'off' : 'on';
const evidenceDir =
  process.env.MVP_H_EVIDENCE_DIR ??
  // 공용 /tmp 고정 경로는 앞선 잡이 다른 소유자로 남기면 EACCES 로 죽는다(run 46340048524).
  // 잡마다 비워지는 작업 폴더 안에 둔다.
  path.join(process.cwd(), 'test-results', 'mvp-h-slice2-evidence');
const evidenceStamp =
  process.env.MVP_H_EVIDENCE_STAMP ?? 'v1.1.0-gpt-codex-20261126-2210';
const widths = [390, 1024, 1440] as const;

test.setTimeout(180_000);

const student = {
  id: 7,
  email: 'slice2-student@test.com',
  name: '조각2 학생',
  role: 'ROLE_STUDENT',
};

const teacher = {
  id: 8,
  email: 'slice2-teacher@test.com',
  name: '조각2 선생님',
  role: 'ROLE_TEACHER',
};

const pageImage =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600"><rect width="1200" height="1600" fill="white"/></svg>';

const responseFor = (url: URL, role: 'student' | 'teacher') => {
  if (url.pathname.endsWith('/member/info')) {
    return role === 'student' ? student : teacher;
  }
  if (url.pathname.includes('/notification/')) return [];
  if (url.pathname.endsWith('/members/profile-image')) {
    return { imageUrl: '', expiresAt: '2026-11-27T00:00:00' };
  }
  if (url.pathname.endsWith('/common/points')) {
    return { balance: 1200, transactions: [] };
  }
  if (url.pathname.endsWith('/student/todos')) {
    return {
      weekOf: '2026-11-23',
      weekEnd: '2026-11-29',
      totalCount: 0,
      doneCount: 0,
      skippedCount: 0,
      items: [],
    };
  }
  if (url.pathname.endsWith('/student/review/overview')) {
    return {
      today: '2026-11-26',
      reviewDay: 1,
      me: { level: 1, exp: 0, expToNext: 100, source: 'FIXTURE' },
      curve: {
        buckets: [],
        dueNow: 0,
        soonForget: { tomorrow: 0, dayAfter: 0 },
      },
    };
  }
  if (url.pathname.endsWith('/student/daily-problems')) {
    return {
      queueDate: '2026-11-26',
      backlogCount: 0,
      onboarding: false,
      items: [],
      handoff: { returnUrl: '/dashboard/student', origin: 'DAILY_PROBLEM' },
    };
  }
  if (url.pathname.endsWith('/student/messages')) return { items: [] };
  if (url.pathname.endsWith('/student/schedule')) {
    return {
      defaultScope: { kind: 'TODAY', until: '2026-11-26' },
      blocks: [
        {
          id: 1,
          date: '2026-11-26',
          startMin: 1080,
          endMin: 1140,
          track: 'TEACHER',
          title: '수학 오답 정리',
          plannedMinutes: 60,
          actualMinutes: 0,
          todoId: null,
          treeNodeId: null,
        },
        {
          id: 2,
          date: '2026-11-26',
          startMin: 1090,
          endMin: 1160,
          track: 'ACADEMY',
          title: '학원 숙제',
          plannedMinutes: 70,
          actualMinutes: 0,
          todoId: null,
          treeNodeId: null,
        },
      ],
    };
  }
  if (url.pathname.endsWith('/student/year-events')) {
    return [
      {
        id: 9,
        kind: 'EXAM',
        title: '2학기 기말고사',
        startsOn: '2026-12-14',
        endsOn: null,
        targetGrade: '2',
      },
    ];
  }
  // 선생님이 학생 노트를 읽는 응답은 모양이 다르다(node 하나, 쪽에 teacherMemo).
  if (url.pathname.endsWith('/teacher/students/7/unit-notes')) {
    return {
      totalPages: 1,
      node: { nodeId: 11, displayName: '등차수열', pageCount: 1 },
      detail: {
        nodeId: 11,
        pages: [
          {
            pageId: 33,
            position: 1,
            source: 'PEN',
            fileName: 'slice2-note.png',
            mimeType: 'image/png',
            sizeBytes: 100,
            // 선생님 화면은 쪽 그림을 눌러 핀 자리를 고르므로 그림 주소가 있어야 한다.
            viewUrl: pageImage,
            cover: true,
            teacherMemo: null,
            createdAt: '2026-11-26T12:00:00',
          },
        ],
        teachingLayers: [],
      },
    };
  }
  if (url.pathname.endsWith('/student/unit-notes')) {
    return {
      totalPages: 1,
      nodes: [],
      detail: {
        nodeId: 11,
        pages: [
          {
            pageId: 33,
            // 단권화 응답 계약(dto PageSchema)이 versionId 를 필수로 요구한다. 없으면 파싱 실패로 스켈레톤에 머문다.
            versionId: 1,
            position: 1,
            source: 'PEN',
            fileName: 'slice2-note.png',
            mimeType: 'image/png',
            sizeBytes: 100,
            viewUrl: null,
            cover: true,
            hiddenByStudent: false,
            teacherId: null,
            teacherMemo: null,
            createdAt: '2026-11-26T12:00:00',
          },
        ],
        teachingLayers: [],
        relatedProblems: [],
      },
    };
  }
  if (url.pathname.endsWith('/unit-notes/pages/33/pins')) return [];
  // 저장된 판 목록(GET)은 배열이다. 빈 객체를 주면 화면이 "저장한 노트를 불러오지 못했어요"로 멈춘다.
  if (url.pathname.endsWith('/student/unit-notes/pages/33/versions')) return [];
  if (url.pathname.endsWith('/teacher/unit-notes/pages/33/handwriting')) {
    return { handwriting: null };
  }
  if (url.pathname.includes('/unit-notes/pages/33/references')) return [];
  if (url.pathname.endsWith('/student/unit-notes/search')) {
    return { items: [], page: 0, hasNext: false };
  }
  if (url.pathname.includes('/unit-notes/11/pages/33/versions')) {
    return { id: 41, versionNo: 2 };
  }
  if (url.pathname.endsWith('/teacher/dashboard/study-rooms')) return [];
  return {};
};

const mockApi = async (page: Page, role: 'student' | 'teacher') => {
  const activityBodies: unknown[] = [];
  const pinBodies: unknown[] = [];
  await setAuthCookie(page);
  // 저장은 필기를 그림으로 올린 뒤 판을 쓴다. 올리기 주소는 밖으로 나가지 않게 여기서 받는다.
  await page.route('**/e2e-upload', (route) => route.fulfill({ status: 200 }));
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/common/media/presign-batch')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody({
          mediaAssetList: [
            {
              id: 1,
              mediaId: '1',
              uploadUrl: '/e2e-upload',
              headers: {},
            },
          ],
        }),
      });
      return;
    }
    if (
      url.pathname.endsWith('/student/activity-sessions') &&
      route.request().method() === 'POST'
    ) {
      activityBodies.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody({ id: activityBodies.length, actualMinutes: 1 }),
      });
      return;
    }
    if (
      url.pathname.endsWith('/teacher/unit-notes/pages/33/pins') &&
      route.request().method() === 'POST'
    ) {
      const body = route.request().postDataJSON();
      pinBodies.push(body);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody({
          id: pinBodies.length,
          versionNo: body.versionNo,
          x: body.x,
          y: body.y,
          body: body.body,
          status: 'OPEN',
          authorKind: 'TEACHER',
          createdAt: '2026-11-26T12:00:00',
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: okBody(responseFor(url, role)),
    });
  });
  return { activityBodies, pinBodies };
};

const screenshot = async (page: Page, screen: string, width: number) => {
  mkdirSync(evidenceDir, { recursive: true });
  await page.screenshot({
    path: path.join(
      evidenceDir,
      `${phase}-${screen}-${width}-${evidenceStamp}.png`
    ),
    fullPage: true,
  });
};

const collectConsoleErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

// 가로 넘침이면 원인 요소(오른쪽 끝이 화면 밖인 것)를 메시지에 담는다.
const expectNoPageOverflow = async (page: Page) => {
  const culprits = await page.evaluate(() => {
    if (document.documentElement.scrollWidth <= window.innerWidth) return [];
    return Array.from(document.body.querySelectorAll('*'))
      .map((el) => ({ el, right: el.getBoundingClientRect().right }))
      .filter(({ right }) => right > window.innerWidth + 1)
      .slice(0, 8)
      .map(
        ({ el, right }) =>
          `${el.tagName.toLowerCase()}[${el.getAttribute('data-testid') ?? ''}].${String(el.className).slice(0, 60)} right=${Math.round(right)} vw=${window.innerWidth}`
      );
  });
  expect(culprits, '가로 넘침 원인 요소').toEqual([]);
};

test.describe('MVP-H 조각 2 실렌더·실클릭', () => {
  test('학생 시간표 탭은 보이고 눌리며 세 폭에서 렌더된다', async ({
    page,
  }) => {
    const consoleErrors = collectConsoleErrors(page);
    await mockApi(page, 'student');

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/dashboard/student');
      await expect(page.locator('body')).toBeVisible();
      await expectNoPageOverflow(page);
      await screenshot(page, 'student-today', width);

      if (phase === 'on') {
        const week = page.getByRole('tab', { name: '이번 주' });
        await expect(week).toBeVisible();
        expect((await week.boundingBox())?.width ?? 0).toBeGreaterThan(0);
        await week.click();
        await expect(page.getByTestId('week-days')).toBeVisible();
        await expectNoPageOverflow(page);
        await screenshot(page, 'student-week', width);

        const year = page.getByRole('tab', { name: '연간' });
        await expect(year).toBeVisible();
        await year.click();
        await expect(
          page.getByRole('heading', {
            name: '연간 계획',
            exact: true,
            level: 2,
          })
        ).toBeVisible();
        await expect(page.getByTestId('year-month-row')).toHaveCount(12);
        await expectNoPageOverflow(page);
        await screenshot(page, 'student-year', width);
        process.stdout.write(
          `SLICE2_METRIC width=${width} yearRows=12 tabsClicked=2 overflow=0\n`
        );
      }
    }
    expect(consoleErrors).toEqual([]);
  });

  test('노트 쓰기 셸은 보기 전환과 저장 버튼이 실제로 눌린다', async ({
    page,
  }) => {
    test.skip(
      phase === 'off',
      '플래그 OFF에서는 신규 노트 쓰기 주소를 노출하지 않는다.'
    );
    const consoleErrors = collectConsoleErrors(page);
    const observations = await mockApi(page, 'student');
    await page.addInitScript(() => localStorage.removeItem('odk.solve.dock'));

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/dashboard/student/unit-notes/11/write?pageId=33');
      await expect(page.getByLabel('필기 칸')).toBeVisible();
      const input = page.getByLabel('필기에 덧붙일 설명');
      await expect(input).toBeEditable();
      const surface = page.getByTestId('solution-drawing-surface');
      const surfaceBox = await surface.boundingBox();
      expect(surfaceBox?.width ?? 0).toBeGreaterThan(0);
      if (surfaceBox) {
        await page.mouse.move(surfaceBox.x + 40, surfaceBox.y + 40);
        await page.mouse.down();
        await page.mouse.move(surfaceBox.x + 120, surfaceBox.y + 100, {
          steps: 5,
        });
        await page.mouse.up();
      }
      await input.fill('등차수열은 공차가 일정한 수열이다.');
      // D-162: 노트 쓰기는 빈 노트 한 장이다. 보기 전환·해설·참고자료 칸은 없고 '자료'·'이어진 개념' 창만 뜬다.
      await expect(page.getByRole('tab', { name: '반반' })).toHaveCount(0);
      await expect(page.getByTestId('docked-references')).toHaveCount(0);
      const tools = page.getByTestId('note-float-buttons');
      const floating = page.getByTestId('note-float-window');
      for (const name of [/^자료/, /^이어진 개념/]) {
        await tools.getByRole('button', { name }).click();
        await expect(floating).toBeVisible();
        const before = await floating.boundingBox();
        expect(before?.width ?? 0).toBeGreaterThan(0);
        await floating.getByRole('button', { name: '닫기' }).click();
        await expect(floating).toHaveCount(0);
      }
      await page.getByRole('button', { name: '저장', exact: true }).click();
      // D-159(AC-85g): 학생에게 '판' 은 없다. 저장하면 내 노트 목록으로 돌아간다.
      await expect(page).toHaveURL(/\/dashboard\/student\/unit-notes(\?|$)/);
      await expect
        .poll(() => observations.activityBodies.length)
        .toBe(widths.indexOf(width) + 1);
      await screenshot(page, 'note-write-saved', width);
      await expectNoPageOverflow(page);
      await screenshot(page, 'note-write', width);
      process.stdout.write(
        `SLICE2_METRIC width=${width} strokeSurfaceWidth=${Math.round(surfaceBox?.width ?? 0)} floatWindows=2 activityPosts=${observations.activityBodies.length} overflow=0\n`
      );
    }
    expect(consoleErrors).toEqual([]);
  });

  // N16(81eecf2e0a): 학생 화면의 핀은 읽기 전용이고, 핀은 선생님이 학생 노트에서 꽂는다.
  test('핀 작성 UI는 세 폭에서 보이고 실제 요청을 보낸다', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    const observations = await mockApi(
      page,
      phase === 'off' ? 'student' : 'teacher'
    );

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const input = page.getByLabel('핀 내용');
      if (phase === 'off') {
        await page.goto('/dashboard/student/unit-notes/11');
        await expect(input).toHaveCount(0);
        await expectNoPageOverflow(page);
        await screenshot(page, 'note-viewer-pin', width);
        process.stdout.write(
          `SLICE2_METRIC width=${width} pinPanel=0 pinPosts=0 overflow=0\n`
        );
        continue;
      }
      await page.goto('/dashboard/teacher/students/7/notes/11');
      const image = page.getByTestId('teacher-note-page').getByAltText('1쪽');
      await expect(image).toBeVisible();
      await image.click({ position: { x: 40, y: 40 } });
      await expect(input).toBeVisible();
      await input.fill(`${width}폭 핀`);
      const button = page.getByRole('button', { name: '핀 꽂기' });
      await expect(button).toBeEnabled();
      const inputBox = await input.boundingBox();
      const buttonBox = await button.boundingBox();
      expect(inputBox?.width ?? 0).toBeGreaterThan(0);
      expect(buttonBox?.width ?? 0).toBeGreaterThan(0);
      await button.click();
      await expect
        .poll(() => observations.pinBodies.length)
        .toBe(widths.indexOf(width) + 1);
      await expectNoPageOverflow(page);
      await screenshot(page, 'note-viewer-pin', width);
      process.stdout.write(
        `SLICE2_METRIC width=${width} pinInputWidth=${Math.round(inputBox?.width ?? 0)} pinButtonWidth=${Math.round(buttonBox?.width ?? 0)} pinPosts=${observations.pinBodies.length} overflow=0\n`
      );
    }
    expect(consoleErrors).toEqual([]);
  });

  test('학생 노트 화면의 핀은 읽기 전용이다', async ({ page }) => {
    test.skip(phase === 'off', '플래그 OFF에서는 노트 보기 화면이 없다.');
    await mockApi(page, 'student');
    // 학생 화면의 핀 목록은 핀이 4개 이상일 때만 그려진다. 빈 목록이면 입력칸이 있어도 안 보여 헛통과한다.
    await page.route('**/student/unit-notes/pages/33/pins', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody(
          [1, 2, 3, 4].map((id) => ({
            id,
            versionNo: 1,
            x: 0.2 * id,
            y: 0.5,
            body: `선생님 핀 ${id}`,
            status: 'OPEN',
            authorKind: 'TEACHER',
            createdAt: '2026-11-26T12:00:00',
          }))
        ),
      })
    );
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/dashboard/student/unit-notes/11');
      await expect(page.getByTestId('note-viewer')).toHaveAttribute(
        'data-readonly',
        'false'
      );
      await expect(page.getByRole('heading', { name: '핀 4' })).toBeVisible();
      await expect(
        page.getByRole('listitem').filter({ hasText: '선생님 핀 4' })
      ).toBeVisible();
      await expect(page.getByLabel('핀 내용')).toHaveCount(0);
      await expect(page.getByRole('button', { name: '핀 달기' })).toHaveCount(
        0
      );
      await expect(page.getByRole('button', { name: '해결됨' })).toHaveCount(0);
    }
  });

  test('선생님 상단 바의 주간 사용 정보와 프로필 메뉴가 실제로 보이고 눌린다', async ({
    page,
  }) => {
    const consoleErrors = collectConsoleErrors(page);
    await mockApi(page, 'teacher');

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/dashboard/teacher');
      if (phase === 'off') {
        const firstRoom = page.getByRole('link', {
          name: '첫 스터디룸 만들기',
        });
        await expect(firstRoom).toBeVisible();
        expect((await firstRoom.boundingBox())?.width ?? 0).toBeGreaterThan(0);
        await firstRoom.click();
        await expect(page).toHaveURL(/\/study-rooms\/new$/);
        await page.goBack();
        await expect(
          page.getByRole('heading', { name: '내 수업' })
        ).toBeVisible();
      } else {
        const profile = page.getByRole('button', { name: '내 정보' });
        await expect(profile).toBeVisible();
        expect((await profile.boundingBox())?.width ?? 0).toBeGreaterThan(0);
        await profile.click();
        await expect(
          page.getByRole('menuitem', { name: '로그아웃' })
        ).toBeVisible();
      }
      if (phase === 'on' && width >= 1024) {
        // QA C9: 주간 사용·포인트는 상단 막대에서 선생님 마이페이지 한 줄로 옮겼다.
        await expect(
          page.getByTestId('odok-top-bar').getByText('이번 주 사용')
        ).toHaveCount(0);
      }
      await expectNoPageOverflow(page);
      await screenshot(page, 'teacher-dashboard', width);
      if (phase === 'on' && width >= 1024) {
        await page.goto('/dashboard/teacher/my');
        // 회장 12-21 결정 ⑦: 시안에 없는 사용량 줄은 마이페이지에서 뺐다.
        await expect(page.getByTestId('teacher-usage-line')).toHaveCount(0);
      }
    }
    expect(consoleErrors).toEqual([]);
  });
});
