import { expect, test } from '@playwright/test';

import { okBody } from './helpers/api-mock';
import { mockMemberInfo, setAuthCookie } from './helpers/auth-mock';

const STUDENT = {
  id: 31,
  email: 'stage3-student@test.com',
  name: '김서준',
  role: 'ROLE_STUDENT',
};
const TEACHER = {
  id: 41,
  email: 'stage3-teacher@test.com',
  name: '한지원',
  role: 'ROLE_TEACHER',
};

const treeNodes = [
  ['ALGEBRA', '등차수열', 78],
  ['ALGEBRA', '등비수열', 48],
  ['ALGEBRA', '수열의 합', 42],
  ['CALCULUS_1', '수열의 극한', 62],
  ['CALCULUS_1', '급수', 18],
  ['CALCULUS_1', '미분법', 84],
  ['PROBABILITY_STATISTICS', '경우의 수', 74],
  ['PROBABILITY_STATISTICS', '조건부확률', 35],
  ['PROBABILITY_STATISTICS', '통계적 추정', 0],
].map(([subject, displayName, masteryScore], index) => ({
  nodeId: index + 1,
  parentId: null,
  subject,
  unit: `unit-${index + 1}`,
  displayName,
  depth: 0,
  masteryScore,
  diagnosedScore: null,
  attemptCount: 8,
  correctCount: 5,
  unitNotePageCount: index % 4,
}));

async function baseApi(page: import('@playwright/test').Page, member: object) {
  await setAuthCookie(page);
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: okBody({}),
    })
  );
  await mockMemberInfo(page, member);
}

test.describe('MVP-G 3단계 1024×768 첫 화면', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('학생 내 성과는 읽기 전용 학습 지도가 첫 카드다', async ({ page }) => {
    await baseApi(page, STUDENT);
    await page.route('**/api/v1/common/tree', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody({ nodes: treeNodes }),
      })
    );
    await page.goto('/dashboard/student/results');
    await expect(page.getByTestId('learning-map')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: '내 학습 지도' })
    ).toBeVisible();
    // 학습 지도는 과목·단원 현황만 보여 준다. 오픈챌린지 문구는 이 카드에 없다
    // (src/tests/features/mvp-g-student-results-folding.test.tsx 가 같은 계약을 단위로 고정).
    await expect(page.getByTestId('learning-map-summary')).toBeVisible();
    await expect(page.getByTestId('learning-map-group-ALGEBRA')).toBeVisible();
    await expect(page.getByTestId('learning-map')).not.toContainText(
      '오픈챌린지'
    );
    await expect(page.getByRole('button', { name: /필기|업로드/ })).toHaveCount(
      0
    );
    await page.screenshot({
      path: 'test-results/mvp-g-stage3/s-result-ok-1024x768.png',
      fullPage: true,
    });
  });

  test('학생 돌아보기는 코치가 보낸 말이 첫 카드다', async ({ page }) => {
    await baseApi(page, STUDENT);
    await page.route('**/api/v1/student/look-back**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody({
          coachMessage:
            '이번 주에는 하루를 적었네. 그날은 무엇부터 시작해서 잘 굴러갔어?',
          calendar: Array.from({ length: 7 }, (_, index) => ({
            date: `2026-08-${String(index + 3).padStart(2, '0')}`,
            todoDone: index === 2 ? 3 : 0,
            todoTotal: index === 2 ? 4 : 0,
            studyMinutes: 0,
            hasRetrospect: index === 2,
            examCount: 0,
          })),
          retrospects: [
            {
              date: '2026-08-05',
              chips: ['FOCUSED'],
              learned: '수열의 합에서 항의 개수를 먼저 셌다.',
              reflected: null,
              tomorrow: null,
            },
          ],
        }),
      })
    );
    await page.goto('/dashboard/student/look-back');
    await expect(page.getByTestId('coach-message')).toBeVisible();
    await expect(page.getByText('코치가 보낸 말')).toBeVisible();
    await expect(page.getByText(/그날은 무엇부터/)).toBeVisible();
    await page.screenshot({
      path: 'test-results/mvp-g-stage3/s-look-week-1024x768.png',
      fullPage: true,
    });
    await page.getByRole('button', { name: '월간' }).click();
    await expect(page.getByText('이 달 회고 1건')).toBeVisible();
  });

  test('학생 돌아보기 기록 0은 코치 말을 지어내지 않는다', async ({ page }) => {
    await baseApi(page, STUDENT);
    await page.route('**/api/v1/student/look-back**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody({ coachMessage: null, calendar: [], retrospects: [] }),
      })
    );
    await page.goto('/dashboard/student/look-back');
    await expect(
      page.getByText(/없는 기록을 지어내서 칭찬하진 않을게/)
    ).toBeVisible();
    await expect(
      page.getByText(
        '아직 돌아볼 기록이 없어요. 빈 날을 채우라고 재촉하지 않습니다.'
      )
    ).toBeVisible();
  });

  test('선생님 내 수업 카드가 손볼 것 내역만 한 줄로 보인다', async ({
    page,
  }) => {
    await baseApi(page, TEACHER);
    await page.route('**/api/v1/teacher/dashboard/study-rooms', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody([
          { id: 12, name: '김서준' },
          { id: 13, name: '박하윤' },
        ]),
      })
    );
    await page.goto('/dashboard/teacher');
    const roomList = page.getByTestId('teacher-rooms-list');
    await expect(roomList).toBeVisible();
    await expect(page.getByText('피드백 달 것').first()).toBeVisible();
    await expect(page.getByText('미확인 제출').first()).toBeVisible();
    await expect(
      page.getByTestId('teacher-learning-inbox-after-rooms')
    ).toHaveCount(0);
    await page.screenshot({
      path: 'test-results/mvp-g-stage3/t-rooms-ok-1024x768.png',
      fullPage: true,
    });
  });

  test('선생님 내 수업 0개는 첫 스터디룸 만들기를 보이고 초대 코드 링크는 없다', async ({
    page,
  }) => {
    await baseApi(page, TEACHER);
    await page.route('**/api/v1/teacher/dashboard/study-rooms', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: okBody([]),
      })
    );
    await page.goto('/dashboard/teacher');
    const emptyState = page.getByTestId('teacher-rooms-empty');
    await expect(emptyState).toBeVisible();
    await expect(
      page.getByRole('link', { name: '첫 스터디룸 만들기' })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: '학생 초대 코드 보기' })
    ).toHaveCount(0);
    await expect(
      page.getByTestId('teacher-learning-inbox-after-rooms')
    ).toHaveCount(0);
    await expect(page.getByRole('link', { name: '수업 만들기' })).toHaveCount(
      0
    );
  });

  test('선생님 마이페이지는 두 번째 전역 화면이다', async ({ page }) => {
    await baseApi(page, TEACHER);
    // 뒤에 건 route 가 위의 {} 보다 먼저 잡는다. 창이 쓰는 세 조회는 계약 모양으로 준다.
    for (const [url, data] of [
      ['**/api/v1/teacher/study-rooms', [{ id: 11, name: '김서준 수업' }]],
      [
        '**/api/v1/teacher/study-rooms/11/invitation',
        { enabled: true, token: 'INVITE-E2E' },
      ],
      ['**/api/v1/teacher/study-rooms/11/join-requests', { items: [] }],
    ] as const) {
      await page.route(url, (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: okBody(data),
        })
      );
    }
    await page.goto('/dashboard/teacher/my');
    await expect(page.getByTestId('teacher-my-page')).toBeVisible();
    // 시안 3.1.12: "학생 초대" 줄을 누르면 학생 현황과 같은 초대 창이 열린다.
    const inviteRow = page.getByTestId('teacher-invite-row');
    await expect(inviteRow).toContainText('학생 초대');
    await inviteRow.click();
    const dialog = page.getByRole('dialog', { name: '학생 초대' });
    await expect(
      dialog.getByRole('combobox', { name: '어느 수업에 초대할까요?' })
    ).toHaveValue('11');
    await expect(
      dialog.getByRole('button', { name: '링크 복사' })
    ).toBeVisible();
    await expect(dialog.getByText('아직 보낸 요청이 없어요')).toBeVisible();
    await expect(page.getByText('이번 주 사용 시간')).toHaveCount(0);
  });
});
