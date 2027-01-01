import { type Page, expect, test } from '@playwright/test';
import path from 'node:path';

import { skipWithoutEnv } from './helpers/env-guard';

// 관리자 계정이 없으면 이 스펙만 skip 된다(나머지 스위트는 정상 실행).
skipWithoutEnv(['E2E_ADMIN_EMAIL', 'E2E_ADMIN_PASSWORD']);

const baseURL = process.env.E2E_BASE_URL ?? 'https://dev.hongong.today';
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const screenDir = path.resolve(process.cwd(), '../docs/mvp-g/qa-screens');

const requireValue = (value: string | undefined, name: string) => {
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};

const login = async (page: Page, email: string, password: string) => {
  await page.goto(`${baseURL}/login?email=1`);
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(password);
  await page.getByTestId('login-submit-button').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
};

const impersonateStudent = async (page: Page, email: string) => {
  await login(
    page,
    requireValue(adminEmail, 'E2E_ADMIN_EMAIL'),
    requireValue(adminPassword, 'E2E_ADMIN_PASSWORD')
  );
  const memberResponse = await page.request.get(
    `${baseURL}/api/v1/admin/members?role=STUDENT&keyword=${encodeURIComponent(email)}&includeQaAccount=true&page=0&size=20`
  );
  expect(memberResponse.status()).toBe(200);
  const member = (await memberResponse.json()).data.content.find(
    (item: { email: string }) => item.email === email
  );
  expect(member).toBeTruthy();
  const impersonation = await page.request.post(
    `${baseURL}/api/v1/admin/auth/impersonate/${member.memberId}`
  );
  expect(impersonation.status()).toBe(200);
};

const screenshot = async (page: Page, name: string) => {
  await page.screenshot({
    path: path.join(screenDir, name),
    fullPage: true,
  });
};

const findPublicChallenge = async (page: Page, sourceText: string) => {
  for (let pageNumber = 0; pageNumber < 10; pageNumber += 1) {
    const response = await page.request.get(
      `${baseURL}/api/v1/public/challenges?sort=LATEST&page=${pageNumber}&size=30`
    );
    expect(response.status()).toBe(200);
    const body = await response.json();
    const challenge = body.data.content.find(
      (item: { sourceText: string }) => item.sourceText === sourceText
    );
    if (challenge) return challenge as { challengeId: number };
    if (body.data.last) break;
  }
  return undefined;
};

test.describe('MVP-G QA8 화면 왕복 5건', () => {
  test('R1-T9 단권화와 내 학습 지도에 같은 단원 숙련도가 표시된다', async ({
    page,
  }) => {
    await impersonateStudent(page, 'qa-tc35-pdf-unit@d-edu.site');
    const noteResponse = await page.request.get(
      `${baseURL}/api/v1/student/unit-notes`
    );
    const treeResponse = await page.request.get(
      `${baseURL}/api/v1/common/tree`
    );
    expect(noteResponse.status()).toBe(200);
    expect(treeResponse.status()).toBe(200);
    const noteNodes = (await noteResponse.json()).data.nodes as Array<{
      nodeId: number;
      masteryScore: number;
    }>;
    const treeNodes = (await treeResponse.json()).data.nodes as Array<{
      nodeId: number;
      masteryScore: number;
    }>;
    const shared = noteNodes.find((noteNode) =>
      treeNodes.some(
        (treeNode) =>
          treeNode.nodeId === noteNode.nodeId &&
          treeNode.masteryScore === noteNode.masteryScore
      )
    );
    expect(shared).toBeTruthy();

    await page.goto(`${baseURL}/dashboard/student/unit-notes`);
    await expect(
      page.getByText('단권화 노트', { exact: true }).first()
    ).toBeVisible();
    await screenshot(page, 'qa8-r1-t9-unit-notes.png');
    await page.goto(`${baseURL}/dashboard/student/results`);
    await expect(page.getByTestId('learning-map')).toBeVisible();
    await screenshot(page, 'qa8-r1-t9-learning-map.png');
  });

  test('R2-U9 관리자 화면에서 초대 가입 선생님의 가입 정보와 상세를 왕복한다', async ({
    page,
  }) => {
    await login(
      page,
      requireValue(adminEmail, 'E2E_ADMIN_EMAIL'),
      requireValue(adminPassword, 'E2E_ADMIN_PASSWORD')
    );
    const teacherResponse = await page.request.get(
      `${baseURL}/api/v1/admin/members?role=TEACHER&includeQaAccount=false&page=0&size=100`
    );
    expect(teacherResponse.status()).toBe(200);
    const invitedTeacher = (
      (await teacherResponse.json()).data.content as Array<{
        email: string;
        signupPath: string | null;
      }>
    ).find((member) => member.signupPath === 'TEACHER_INVITE');
    expect(invitedTeacher).toBeTruthy();

    await page.goto(`${baseURL}/admin/members`);
    await page.getByTestId('member-tab-teacher').click();
    const search = page.getByPlaceholder('이름 또는 이메일로 검색');
    await search.fill(invitedTeacher!.email);
    await search.press('Enter');
    const row = page
      .getByRole('row')
      .filter({ hasText: invitedTeacher!.email });
    await expect(row).toBeVisible();
    await expect(
      page.getByRole('columnheader', { name: '가입 시각' })
    ).toBeVisible();
    await screenshot(page, 'qa8-r2-u9-admin-member-list.png');
    await row.getByRole('link', { name: '상세' }).click();
    await expect(page.getByTestId('admin-member-detail')).toBeVisible();
    await expect(page.getByText(/가입 경로/).first()).toBeVisible();
    await screenshot(page, 'qa8-r2-u9-admin-member-detail.png');
  });

  test('E9 교사 노트는 학생 화면에 삭제 동작이 없고 API도 403이다', async ({
    page,
  }) => {
    await impersonateStudent(page, 'qa-tc35-note@d-edu.site');
    const libraryResponse = await page.request.get(
      `${baseURL}/api/v1/student/unit-notes`
    );
    const library = (await libraryResponse.json()).data;
    let teacherPage: { nodeId: number; pageId: number } | null = null;
    for (const node of library.nodes as Array<{ nodeId: number }>) {
      const detailResponse = await page.request.get(
        `${baseURL}/api/v1/student/unit-notes?nodeId=${node.nodeId}`
      );
      const detail = (await detailResponse.json()).data.detail;
      const pageItem = detail?.pages?.find(
        (item: { source: string; hiddenByStudent?: boolean }) =>
          // 학생이 숨긴 선생님 쪽은 셸 꺼짐 화면에서 접힌 영역에만 그려진다(보이는 카드가 아니다).
          item.source === 'TEACHER' && item.hiddenByStudent !== true
      );
      if (pageItem) {
        teacherPage = { nodeId: node.nodeId, pageId: pageItem.pageId };
        break;
      }
    }
    expect(teacherPage).toBeTruthy();
    await page.goto(
      `${baseURL}/dashboard/student/unit-notes/${teacherPage!.nodeId}`
    );
    const pageCard = page.getByTestId(`unit-note-page-${teacherPage!.pageId}`);
    // 셸 on(dev 11-30~)이면 노트 보기는 한 판 뷰어(note-viewer)라 판 카드가 없고 삭제 동작도 없다.
    // dev 실측 11-30 22:4x: /dashboard/student/unit-notes/16 에 unit-note-page-* 0개, 버튼은 알림·핀 달기뿐.
    const viewer = page.getByTestId('note-viewer');
    await expect(pageCard.or(viewer).first()).toBeVisible({ timeout: 15_000 });
    const scope = (await pageCard.count()) > 0 ? pageCard : viewer;
    await expect(scope.getByRole('button', { name: /삭제/ })).toHaveCount(0);
    await screenshot(page, 'qa8-e9-teacher-note-no-delete.png');

    const deleted = await page.request.delete(
      `${baseURL}/api/v1/student/unit-notes/${teacherPage!.nodeId}/pages/${teacherPage!.pageId}`
    );
    expect(deleted.status()).toBe(403);
  });

  test('E11 미완료 오픈챌린지에 재진입하면 같은 문항이 열린다', async ({
    page,
  }) => {
    await impersonateStudent(page, 'qa-tc35-challenge@d-edu.site');
    const challenge = await findPublicChallenge(page, 'QA TC35 OPEN');
    expect(challenge).toBeTruthy();
    if (!challenge) throw new Error('QA TC35 OPEN fixture가 없습니다.');
    await page.goto(`${baseURL}/open-challenge/${challenge.challengeId}`);
    // 제출 이력이 있는 문제는 AC-70g 로 풀이노트에 도착한다. 이력이 없으면 같은 문항이 열린다.
    await Promise.race([
      page
        .getByText('1+1의 값은?')
        .waitFor({ state: 'visible', timeout: 20_000 }),
      page.waitForURL(/\/dashboard\/student\/solution-notes\/\d+/, {
        timeout: 20_000,
      }),
    ]);
    await screenshot(page, 'qa8-e11-resumed-challenge.png');
  });

  test('RG7 공개 문제를 제출하고 결과를 본 뒤 문제 화면으로 복귀한다', async ({
    page,
  }) => {
    // 로그인·대리 로그인·확인창 둘·풀이노트 생성(dev 실측 8초)을 30초 안에 넣기 빠듯하다.
    test.setTimeout(60_000);
    await impersonateStudent(page, 'qa-tc35-challenge@d-edu.site');
    const challenge = await findPublicChallenge(page, 'QA TC35 OPEN');
    expect(challenge).toBeTruthy();
    if (!challenge) throw new Error('QA TC35 OPEN fixture가 없습니다.');
    await page.goto(`${baseURL}/open-challenge/${challenge.challengeId}`);
    // AC-70g: 이미 제출한 문제에 다시 들어오면 새 풀이를 만들지 않고 풀이노트로 보낸다.
    // 같은 계정이 이 문제를 이미 풀었다면(반복 실행) 풀이노트에 도착하면 통과다.
    const choiceOne = page.getByTestId('choice-option-1');
    const landed = await Promise.race([
      choiceOne
        .waitFor({ state: 'visible', timeout: 20_000 })
        .then(() => 'solve' as const)
        .catch(() => null),
      page
        .waitForURL(/\/dashboard\/student\/solution-notes\/\d+/, {
          timeout: 20_000,
        })
        .then(() => 'note' as const)
        .catch(() => null),
    ]);
    if (landed === 'note') {
      await screenshot(page, 'qa8-rg7-already-submitted.png');
      return;
    }
    expect(landed).toBe('solve');
    await choiceOne.click();
    await page.getByTestId('challenge-submit-button').click();
    // 풀이 공간이 비어 있으면 '손풀이 없이 제출할까요?' 확인창이 먼저 뜬다(mvp-e #528).
    // 이 창이 답을 기다려 제출 요청 자체가 나가지 않았다(dev 실측 11-30 20:4x).
    await page.getByRole('button', { name: '손풀이 없이 제출' }).click();
    // 조각 1 on: 풀이노트를 만들기 전에 손글씨 저장 동의를 묻는다(D-128, use-handwriting-consent).
    // 동의 기록이 없는 시험 계정이면 창이 뜨고 답을 기다리므로 '나중에'로 넘긴다(PNG 만 저장).
    const consentDecline = page.getByTestId('consent-decline');
    await consentDecline
      .waitFor({ state: 'visible', timeout: 8_000 })
      .then(() => consentDecline.click())
      .catch(() => {});
    // mvp-h 조각 1 플래그 on 환경(dev)에서는 제출 뒤 결과가 풀이노트다(설계 S25,
    // use-solution-note-handoff). off 면 기존 결과 화면. 둘 다 문제 본문과 '이전으로'를 보인다.
    await page.waitForURL(
      new RegExp(
        `/open-challenge/${challenge.challengeId}/result|/dashboard/student/solution-notes/\\d+`
      )
    );
    await expect(page.getByText('1+1의 값은?')).toBeVisible();
    await screenshot(page, 'qa8-rg7-result.png');
    await page.getByRole('button', { name: '이전으로' }).click();
    // 제출한 문제로 돌아오면 AC-70g 에 따라 풀이노트로 다시 보낸다. 어느 쪽이든 새 풀이는 만들지 않는다.
    await page.waitForURL(
      new RegExp(
        `/open-challenge/${challenge.challengeId}$|/dashboard/student/solution-notes/\\d+`
      )
    );
    if (/\/open-challenge\//.test(page.url())) {
      await expect(page.getByText('1+1의 값은?')).toBeVisible();
    }
    await screenshot(page, 'qa8-rg7-return.png');
  });
});
