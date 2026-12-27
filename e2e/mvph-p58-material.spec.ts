/**
 * 58일 일차 화면의 "보고 쓸 자료" 칸: 구간 목록이 사진·영상에 밀려 0px 로 접히지 않는지 실제 렌더 높이로 잰다
 * (1024x768 태블릿 가로에서 접혔던 결함). API 는 모두 가짜라 계정·백엔드가 필요 없다.
 * 실행: npx playwright test -c playwright.mvph-p58-material.config.ts
 */
import { type Page, expect, test } from '@playwright/test';

import { okBody, setupCatchAll } from './helpers/api-mock';
import { mockMemberInfo, setAuthCookie } from './helpers/auth-mock';

const VIEWPORTS = [
  [1024, 768],
  [1024, 600],
  [1180, 820],
  [1440, 900],
  [390, 844],
] as const;

const DAY = {
  dayNo: 1,
  title: '[QA 시드] 28일차 개념 영상 · 개념노트 1쪽',
  status: 'OPEN',
  videoUnlocked: false,
  submitted: false,
  referenceAnchors: ['1일차'],
  date: '2026-12-28',
  assignments: [],
  done: false,
};

const TEACHER_MATERIALS = [1, 2, 3].map((no) => ({
  id: `m${no}`,
  kind: 'image',
  title: `판서 ${no}`,
  sub: '12/28 수업',
  taughtOn: '2026-12-28',
  thumb: '/favicon.ico',
}));

const json = (data: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: okBody(data),
});

const open = async (page: Page, width: number) => {
  await setAuthCookie(page);
  // 나중에 건 route 가 먼저 잡는다. 전부 막는 것부터 건다.
  await setupCatchAll(page);
  await mockMemberInfo(page, {
    id: 7,
    name: '학생',
    nickname: '학생',
    email: 'student@example.com',
    role: 'ROLE_STUDENT',
    isProfilePublic: false,
  });
  await page.route('**/api/v1/**/track*', (route) =>
    route.fulfill(json({ track: 'PAID', studyRoomId: null }))
  );
  await page.route(/\/program\/days(\?|$)/, (route) =>
    route.fulfill(json([DAY]))
  );
  await page.route(/\/program\/days\/1(\?|$)/, (route) =>
    route.request().resourceType() === 'document'
      ? route.continue()
      : route.fulfill(json(DAY))
  );
  await page.route('**/api/v1/student/teacher-materials', (route) =>
    route.fulfill(json(TEACHER_MATERIALS))
  );
  await page.goto('/dashboard/student/program/days/1');
  await expect(page.getByTestId('p58-teacher-material-row')).toHaveCount(3);
  // 개발 서버에만 뜨는 개발 도구 단추가 390 폭에서 입력 단추를 가린다.
  await page.addStyleTag({
    content: '.tsqd-parent-container,nextjs-portal{display:none!important}',
  });
  if (width < 1024)
    await page.getByRole('tab', { name: '자료에서 붙일 곳' }).click();
};

/** 목록이 내용만큼의 높이를 받았는지(접히면 height 가 scrollHeight 보다 작다). */
const expectListNotCollapsed = async (page: Page) => {
  const size = await page.getByTestId('p58-chapters').evaluate((list) => ({
    height: list.getBoundingClientRect().height,
    need: list.scrollHeight,
  }));
  expect(size.need).toBeGreaterThan(0);
  expect(Math.ceil(size.height)).toBeGreaterThanOrEqual(size.need);
};

// 태블릿 가로: 스크롤하기 전 첫 화면에 구간 목록 제목과 첫 줄 단추가 다 보여야 아래에 목록이 있는 줄 안다.
for (const [width, height] of [
  [1024, 768],
  [1180, 820],
] as const) {
  test(`${width}x${height} 첫 화면에 구간 목록 첫 줄 단추가 보인다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, width);
    const list = page.getByTestId('p58-chapters');

    for (const name of ['내 교재', '학원 프린트']) {
      await page.getByRole('tab', { name }).click();
      await expect(list.getByRole('heading')).toBeInViewport({
        ratio: 1,
        timeout: 10_000,
      });
      await expect(
        list.getByRole('button', { name: '1일차 노트에 붙이기' })
      ).toBeInViewport({ ratio: 1, timeout: 10_000 });
    }
  });
}

for (const [width, height] of VIEWPORTS) {
  test(`${width}x${height} 구간 목록이 접히지 않고 두 단추로 노트에 붙는다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, width);
    const list = page.getByTestId('p58-chapters');

    await expectListNotCollapsed(page);
    await list.getByRole('button', { name: '1일차 노트에 붙이기' }).click();
    await expect(page.getByText('교재 1일차')).toBeAttached();
    await list.getByRole('textbox', { name: '교재 쪽' }).fill('112쪽');
    await list
      .getByRole('button', { name: '노트에 붙이기', exact: true })
      .click();
    await expect(page.getByText('교재 112쪽')).toBeAttached();

    for (const name of ['인강·교무실 영상', '학원 프린트']) {
      await page.getByRole('tab', { name }).click();
      await expectListNotCollapsed(page);
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
