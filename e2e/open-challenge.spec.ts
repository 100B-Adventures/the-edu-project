import { PRIVATE, PUBLIC } from '@/shared/constants';
import { type Locator, type Page, expect, test } from '@playwright/test';

import { loginAsStudent } from './helpers/auth';

/* ─────────────────────────────────────────────────────
 * AI 코치 손글씨 캡처 헬퍼
 *  - drawDiagonalStroke: 드로잉 캔버스에 실제 마우스 포인터 이벤트로 획을 그린다.
 *  - readPngSize: PNG IHDR 청크에서 폭/높이를 직접 파싱한다(외부 의존 없음).
 *    시그니처 8B + length 4B + "IHDR" 4B 다음에 width(4B BE)·height(4B BE).
 *  - openSolvePage: 문제 화면을 열고 시험지 배치(짝 문제 칸)가 자리 잡을 때까지 기다린다.
 *  - openAiAsk: 오른쪽 'AI 질문' 단추를 눌러 AI 코치 창을 연다.
 * ────────────────────────────────────────────────────*/
async function drawDiagonalStroke(page: Page, canvas: Locator) {
  // 풀이 공간 앞의 문제 카드는 sticky 이다. scrollIntoViewIfNeeded 만 호출하면
  // 캔버스의 DOM 좌표는 뷰포트 안이어도 실제 hit target 은 문제 카드일 수 있다.
  // 브라우저 hit test 로 캔버스가 직접 포인터를 받는 두 점을 고른 뒤 그 사이를 긋는다.
  const drawingCanvas = canvas.locator('canvas');
  await expect(drawingCanvas).toBeVisible();
  await drawingCanvas.evaluate((element) => {
    for (const eventName of ['pointerdown', 'pointermove', 'pointerup']) {
      element.addEventListener(
        eventName,
        (event) => {
          const pointerEvent = event as PointerEvent;
          const previous =
            element.getAttribute('data-pointer-diagnostic') ?? '';
          element.setAttribute(
            'data-pointer-diagnostic',
            `${previous}${eventName}:${pointerEvent.pointerId}:${pointerEvent.buttons}|`
          );
        },
        { capture: true }
      );
    }
  });
  const strokePath = await drawingCanvas.evaluate(async (element) => {
    const findScrollParent = () => {
      let current = element.parentElement;
      while (current) {
        const { overflowY } = window.getComputedStyle(current);
        if (
          /(auto|scroll)/.test(overflowY) &&
          current.scrollHeight > current.clientHeight
        ) {
          return current;
        }
        current = current.parentElement;
      }
      return document.scrollingElement;
    };

    const findUncoveredPath = () => {
      const rect = element.getBoundingClientRect();
      const visibleTop = Math.max(rect.top, 0) + 16;
      const visibleBottom = Math.min(rect.bottom, window.innerHeight) - 16;
      const availablePoints: Array<{ x: number; y: number }> = [];

      for (let y = visibleTop; y <= visibleBottom; y += 16) {
        for (let ratio = 0.15; ratio <= 0.85; ratio += 0.1) {
          const x = rect.left + rect.width * ratio;
          if (document.elementFromPoint(x, y) === element) {
            availablePoints.push({ x, y });
          }
        }
      }

      const start = availablePoints[0];
      const end = availablePoints.at(-1);
      if (!start || !end || Math.hypot(end.x - start.x, end.y - start.y) < 32) {
        return null;
      }
      return {
        startX: start.x,
        startY: start.y,
        endX: end.x,
        endY: end.y,
      };
    };

    element.scrollIntoView({ block: 'end', inline: 'nearest' });
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    let path = findUncoveredPath();
    if (path) return path;

    const scrollParent = findScrollParent();
    if (scrollParent) scrollParent.scrollTop = scrollParent.scrollHeight;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    path = findUncoveredPath();
    if (path) return path;

    // 끝까지 내리면 440px 캔버스의 윗부분이 고정 헤더 밑으로 들어가는 레이아웃도 있다.
    // 약간 되올려 실제 그리기 영역을 헤더 아래에 놓고 다시 hit test 한다.
    if (scrollParent)
      scrollParent.scrollTop = Math.max(0, scrollParent.scrollTop - 160);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    path = findUncoveredPath();
    if (path) return path;

    const rect = element.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = Math.max(0, Math.min(window.innerHeight - 1, rect.top + 1));
    const blocker = document.elementFromPoint(centerX, centerY);
    throw new Error(
      `캔버스가 포인터를 받을 수 없습니다. rect=${JSON.stringify({
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        left: rect.left,
      })}, blocker=${blocker?.tagName ?? 'none'}:${blocker?.getAttribute('data-testid') ?? blocker?.className ?? ''}`
    );
  });

  await page.mouse.move(strokePath.startX, strokePath.startY);
  await page.mouse.down();
  await page.mouse.move(
    (strokePath.startX + strokePath.endX) / 2,
    (strokePath.startY + strokePath.endY) / 2,
    { steps: 5 }
  );
  await page.mouse.move(strokePath.endX, strokePath.endY, { steps: 5 });
  await page.mouse.up();

  // 획이 안 들어갔을 때 원인을 가르는 진단 출력이다.
  // eslint-disable-next-line no-console
  console.log(
    `POINTER_DIAGNOSTIC ${await drawingCanvas.getAttribute('data-pointer-diagnostic')}`
  );

  // 획이 실제로 기록됐는지 여기서 확인한다. 이 단언이 없으면 획이 안 들어간 채로
  // 뒤 단계가 진행돼, 원인이 "이미지가 안 실렸다"로 잘못 보고된다.
  await expect(canvas.getByText('펜슬로 풀이를 적어보세요')).toBeHidden();
}

function readPngSize(buffer: Buffer): { width: number; height: number } {
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

/**
 * 이 파일의 AI 코치 검사는 attempt 를 IN_PROGRESS → AI_COACHING 으로 전이시키고
 * 끝낸다(정상 종료·제출 없음). 실서버가 회원+챌린지당 "진행 중" attempt 를
 * 하나만 인정하고 이어 주기 때문에(ChallengeAttemptService.create), 세션을
 * 정리하지 않으면 다음 실행(또는 dev 를 공유하는 다른 QA 실행)이 같은
 * attempt 를 재사용하다 CHALLENGE_ATTEMPT_NOT_IN_PROGRESS(409) 로 막힌다.
 * (실측: 2026-08-09 dev 에서 challengeId=4000 계정에 stale AI_COACHING
 * attempt 8개가 누적돼 이 파일의 두 검사가 전부 실패했다.) 매 검사 뒤
 * 남은 활성 attempt 를 명시적으로 중단시켜 다음 실행이 깨끗하게 시작하게 한다.
 */
async function abandonActiveAttempt(page: Page, challengeId: number) {
  const res = await page.request.get(
    `/api/v1/common/challenges/${challengeId}/my-active-attempt`
  );
  if (res.status() !== 200) return;
  const body = await res.json().catch(() => null);
  const attemptId = body?.data?.attemptId;
  if (!attemptId) return;
  await page.request
    .patch(`/api/v1/common/challenge-attempts/${attemptId}/abandon`)
    .catch(() => {
      // 정리 실패가 검사 결과를 가리지 않게 한다 — 다음 실행에서 다시 시도된다.
    });
}

type AiCoachMessagesRequestBody = {
  studentSolutionImageMediaId?: string;
};

/**
 * AI 코치 검사 전용 문제 번호.
 *
 * 같은 파일의 제출 검사가 4000번을 완료 상태로 만들어, 뒤따르는 코치 검사가
 * 항상 실패했다(2026-08-09 실측). 번호를 갈라 그 간섭을 없앤다.
 */
const COACH_CHALLENGE_ID = 4001;

/** 이어하기 검사 전용 문제 번호. 손글씨 검사와 시도 상태가 얽히지 않게 따로 쓴다. */
const RESUME_CHALLENGE_ID = 4002;

/**
 * 코치를 시작할 수 있는 새 시도를 만들어 둔다.
 *
 * 서버는 코치 세션을 **진행 중인 시도에서만** 연다. 한 번 코치를 켜면 그 시도는
 * 코칭 상태로 넘어가고, 그 뒤로는 같은 시도에서 다시 못 연다
 * (409 CHALLENGE_ATTEMPT_NOT_IN_PROGRESS). 즉 문제 번호를 바꾸는 것만으로는
 * 한 번 돌고 나면 또 막힌다. 매 실행마다 새 시도를 만들어야 반복 실행이 성립한다.
 */
async function ensureFreshAttempt(page: Page, challengeId: number) {
  type AttemptCreated = { attemptId: number; status: string };
  const createAttempt = async (): Promise<AttemptCreated> => {
    const response = await page.request.post(
      '/api/v1/common/challenge-attempts',
      { data: { challengeId } }
    );
    expect(
      response.status(),
      `코치 검사용 시도 생성 실패: HTTP ${response.status()}`
    ).toBeLessThan(300);
    const body = (await response.json()) as { data?: AttemptCreated };
    return body.data as AttemptCreated;
  };

  let attempt = await createAttempt();
  if (attempt.status === 'IN_PROGRESS') return;

  // 코칭 중으로 남은 시도가 있으면 제출해 닫는다. 안 닫으면 "이어 풀기" 규칙이 그
  // 시도를 계속 돌려주고, 코치 세션은 진행 중 시도만 받으므로 영원히 못 연다.
  const submitted = await page.request.post(
    `/api/v1/common/challenge-attempts/${attempt.attemptId}/submit`,
    { data: { selectedAnswer: '1' } }
  );
  expect(
    submitted.status(),
    `코칭 중 시도 정리 실패: HTTP ${submitted.status()}`
  ).toBeLessThan(300);

  attempt = await createAttempt();
  expect(attempt.status, '정리 후에도 새 시도가 진행 중 상태가 아니다').toBe(
    'IN_PROGRESS'
  );
}

/**
 * 짝 문제는 화면이 뜬 뒤에 따로 불러온다. 도착하면 한 열이던 종이가 두 열로 바뀌어 필기 칸이
 * 옮겨 가므로, 그 전에 좌표를 잡으면 획이 짝 문제 칸에 떨어진다. 배치가 정해진 뒤에 넘어간다.
 */
async function openSolvePage(page: Page, challengeId: number) {
  const pairResponse = page.waitForResponse(
    (response) =>
      response.url().includes(`/public/challenges/${challengeId}/pair`),
    { timeout: 60_000 }
  );
  await page.goto(PUBLIC.CHALLENGES.DETAIL(challengeId));
  const response = await pairResponse;
  const body = response.ok() ? await response.json() : null;
  if (body?.data?.partner) {
    await expect(page.getByTestId('solve-partner')).toBeVisible();
  }
}

/**
 * 풀이 필기는 학생이 AI 전송에 동의한 계정에서만 올라간다(기록이 없으면 꺼짐, AC-48m).
 * 시험 계정의 동의 상태는 바꾸지 않고 화면이 읽는 답만 '동의함'으로 둔다. 서버는 실제 동의가
 * 없으면 그림을 AI 에 넘기지 않으므로, 여기서 지키는 것은 화면의 업로드·전송 동작이다.
 */
async function mockAiConsentGranted(page: Page) {
  await page.route('**/api/v1/student/consents/AI_OVERSEAS_TRANSFER', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 200,
        message: 'ok',
        data: { granted: true },
      }),
    })
  );
}

/**
 * 로그인 풀이 화면의 AI 코치는 오른쪽 'AI 질문' 창이다(화면 정의 day.solve).
 * 창 배치는 기기에 남으므로, 이미 열려 돌아온 경우에는 다시 누르지 않는다(누르면 닫힌다).
 */
async function openAiAsk(page: Page) {
  const launcher = page.getByTestId('edit-rail-ai-ask');
  await expect(launcher).toBeVisible();
  if ((await launcher.getAttribute('aria-pressed')) !== 'true') {
    await launcher.click();
  }
  await expect(page.getByTestId('ai-coach-message-input')).toBeVisible({
    timeout: 20_000,
  });
}

/* ─────────────────────────────────────────────────────
 * 오픈챌린지 — 2.0 핵심 플로우 E2E
 *  - 로그인 redirect 보존(도전장 링크 → 로그인 왕복 후 복귀) 회귀 가드
 *  - 풀이 제출 → 결과 화면 → 학습 허브 렌더 스모크
 * ────────────────────────────────────────────────────*/

// ─── 로그인 redirect 보존 ───
// 도전장(/invite/challenge/:token) 같은 딥링크에서 비로그인으로 진입하면
// ?redirect=<경로> 를 달고 로그인으로 보내는데, 로그인 후 그 경로로 돌아와야 한다.
// (이전 버그: useLogin 이 redirect 를 무시하고 역할별 기본 경로로만 이동)
test.describe('로그인 redirect 보존', () => {
  test('redirect 파라미터가 있으면 로그인 후 해당 경로로 복귀한다', async ({
    page,
  }) => {
    const target = PRIVATE.POINTS.INDEX; // 학생이 접근 가능한 내부 경로
    await page.goto(`/login?redirect=${encodeURIComponent(target)}`);

    await page
      .getByTestId('login-email-input')
      .fill(process.env.E2E_STUDENT_EMAIL!);
    await page
      .getByTestId('login-password-input')
      .fill(process.env.E2E_STUDENT_PASSWORD!);
    await page.getByTestId('login-submit-button').click();

    await page.waitForURL(`**${target}`);
    await expect(page).toHaveURL(new RegExp(`${target}$`));
  });

  test('redirect 가 외부 URL이면 무시하고 역할 기본 경로로 이동한다(오픈 리다이렉트 가드)', async ({
    page,
  }) => {
    await page.goto(
      `/login?redirect=${encodeURIComponent('https://evil.example.com')}`
    );
    const appOrigin = new URL(page.url()).origin;

    await page
      .getByTestId('login-email-input')
      .fill(process.env.E2E_STUDENT_EMAIL!);
    await page
      .getByTestId('login-password-input')
      .fill(process.env.E2E_STUDENT_PASSWORD!);
    await page.getByTestId('login-submit-button').click();

    await expect(page).toHaveURL(
      (url) =>
        url.origin === appOrigin &&
        ['/learning', '/dashboard/student'].includes(url.pathname)
    );
    expect(new URL(page.url()).origin).toBe(appOrigin);
    expect(new URL(page.url()).hostname).not.toBe('evil.example.com');
  });
});

// ─── 풀이 제출 → 결과 → 학습 허브 ───
test.describe('오픈챌린지 풀이 → 결과', () => {
  test.setTimeout(60_000);

  test('문제를 선택·제출하면 결과 화면으로 이동하고 학습 허브가 렌더된다', async ({
    page,
  }) => {
    await loginAsStudent(page);
    await page.goto(PUBLIC.CHALLENGES.DETAIL(4000));
    await expect(page.getByTestId('challenge-submit-button')).toBeVisible();

    // 첫 번째 선택지 선택 후 제출 (정답 여부와 무관하게 결과 화면 이동).
    await page.getByTestId('choice-option-0').click();
    await page.getByTestId('challenge-submit-button').click();

    // 손풀이 없이 제출하면 확인 대화가 먼저 뜬다(2026-08 도입). 이 검사는 손풀이를
    // 그리지 않으므로 항상 뜬다. 대화를 넘겨야 제출이 실제로 진행된다.
    const noDrawingConfirm = page.getByRole('button', {
      name: '손풀이 없이 제출',
    });
    if (await noDrawingConfirm.isVisible().catch(() => false)) {
      await noDrawingConfirm.click();
    }

    await page.waitForURL(/\/open-challenge\/[^/]+\/result$/);
    await expect(page).toHaveURL(/\/result$/);

    // 보상 영역이 결과 화면에서 닫힌다(정답/오답 무관하게 노출).
    // 풀이 완료 후 "포인트·약점 나무가 자랐다 / 약점으로 표시됐다"를 보여줘야 한다.
    await expect(page.getByTestId('challenge-reward')).toBeVisible();
    // 사이드바에도 같은 이름의 약점 나무 링크가 있으므로 보상 영역 안으로 범위를 좁힌다.
    // 문구를 정확히 지정하지 않는 이유: 정답이면 "내 약점 나무 보기", 오답이면
    // "약점 나무에서 채우기"로 갈리는데 이 검사는 정답 여부를 고정하지 않는다.
    await expect(
      page
        .getByTestId('challenge-reward')
        .getByRole('link', { name: /약점 나무/ })
    ).toBeVisible();

    // 게이미피케이션 지표 페이지가 풀이 후에도 정상 렌더되는지 스모크.
    await page.goto(PRIVATE.LEARNING.INDEX);
    await expect(page).toHaveURL(/\/learning$/);
    await page.goto(PRIVATE.POINTS.INDEX);
    await expect(page).toHaveURL(/\/points$/);
  });
});

// ─── AI 코치 — 손글씨 풀이 캡처(§ai-coach-improvement-plan Phase 1b A-1/A-2) ───
test.describe('AI 코치 — 손글씨 풀이 캡처', () => {
  // 로컬 Turbopack 첫 컴파일과 dev API 로그인이 각각 수십 초 걸릴 수 있다.
  // 전역 devremote 제한(180초)보다 짧게 덮어써 제품 assertion 전에 끊지 않는다.
  test.setTimeout(180_000);

  test.beforeEach(async ({}, testInfo) => {
    test.skip(
      !['devremote', 'coach'].includes(testInfo.project.name),
      '실제 API 시도 상태를 쓰는 코치 검사는 격리된 coach 또는 devremote 프로젝트에서만 실행한다.'
    );
  });

  test.afterEach(async ({ page }) => {
    await abandonActiveAttempt(page, COACH_CHALLENGE_ID);
  });

  test('드로잉 후 메시지를 보내면 studentSolutionImageMediaId가 실리고, 업로드 이미지 종횡비가 캔버스 실측과 일치한다', async ({
    page,
  }) => {
    await loginAsStudent(page);
    await expect
      .poll(
        async () => (await page.request.get('/api/v1/member/info')).status(),
        {
          timeout: 30_000,
        }
      )
      .toBe(200);
    await ensureFreshAttempt(page, COACH_CHALLENGE_ID);
    await mockAiConsentGranted(page);
    await openSolvePage(page, COACH_CHALLENGE_ID);
    await expect(page.getByTestId('solution-drawing-surface')).toBeVisible();

    // presign-batch → S3 PUT 은 실제로 통과시키되(passthrough), PUT 바디(PNG)만 가로채 관찰한다.
    let uploadedPngBuffer: Buffer | null = null;
    await page.route('**/*', async (route) => {
      const request = route.request();
      const contentType = request.headers()['content-type'] ?? '';
      if (request.method() === 'PUT' && contentType.includes('image/png')) {
        uploadedPngBuffer = request.postDataBuffer();
        if (process.env.E2E_LOCAL_UPLOAD_STUB === '1') {
          await route.fulfill({ status: 200, body: '' });
          return;
        }
      }
      // continue 는 먼저 건 대역(AI 동의)을 건너뛴다. 나머지 요청은 다음 처리기로 넘긴다.
      await route.fallback();
    });

    // AI 코치 메시지 전송 요청 바디를 가로채 studentSolutionImageMediaId 실림을 검증한다.
    // (mutable let 대신 컨테이너 객체를 쓴다 — 중첩 async 콜백에서 재할당되는
    //  let 변수는 이 파일 환경에서 tsc가 사용 시점 타입을 never로 오추론한다.)
    const messagesRequest: { body: AiCoachMessagesRequestBody | null } = {
      body: null,
    };
    await page.route(
      '**/api/v1/common/ai-coaching-sessions/*/messages',
      async (route) => {
        if (route.request().method() === 'POST') {
          messagesRequest.body = route.request().postDataJSON();
        }
        await route.continue();
      }
    );

    const surface = page.getByTestId('solution-drawing-surface');
    await expect(surface).toBeVisible();
    const aiMessages = page.getByTestId('ai-coach-message-ai');
    const aiMessageCountBeforeSend = await aiMessages.count();

    await drawDiagonalStroke(page, surface);

    // 캔버스 폭은 세션이 확인된 뒤 사이드바가 붙으면서 300ms 에 걸쳐 줄어든다.
    // 내보낸 이미지는 획을 그은 그 순간의 폭으로 만들어지므로, 비교 기준도
    // 그리기 이전이 아니라 그리기 직후의 값이어야 한다. 그리기 전 값과 비교하면
    // 화면이 아직 넓던 시점의 숫자와 견주게 돼 제품이 멀쩡해도 어긋난다.
    // 테두리 2px 이 낀 boundingBox 대신 안쪽 크기를 쓴다.
    const surfaceBox = await surface.evaluate((element) => ({
      width: element.clientWidth,
      height: element.clientHeight,
    }));

    await openAiAsk(page);
    await page.getByTestId('ai-coach-message-input').fill('이 문제 힌트 줘');
    await page.getByTestId('ai-coach-send-button').click();

    await expect
      .poll(() => messagesRequest.body, { timeout: 15_000 })
      .not.toBeNull();
    expect(messagesRequest.body?.studentSolutionImageMediaId).toBeTruthy();
    await expect
      .poll(() => aiMessages.count(), { timeout: 30_000 })
      .toBeGreaterThan(aiMessageCountBeforeSend);

    await expect
      .poll(() => uploadedPngBuffer, { timeout: 15_000 })
      .not.toBeNull();
    const { width, height } = readPngSize(uploadedPngBuffer!);
    const exportedRatio = width / height;
    const expectedRatio = surfaceBox.width / surfaceBox.height;

    // 회귀 가드: 과거 버그(고정 1000×440 캔버스)였다면 이 비율은 실제 캔버스
    // 폭·높이와 무관하게 항상 1000/440≈2.27로 고정됐다(가로 왜곡). 종횡비 보존
    // 수정 후에는 실측 surface 비율(±15%)과 일치해야 한다.
    expect(
      Math.abs(exportedRatio - expectedRatio) / expectedRatio
    ).toBeLessThan(0.15);
  });

  test('풀이 이미지 업로드가 실패하면 조용히 넘어가지 않고 재시도/스킵을 물어본다', async ({
    page,
  }) => {
    await loginAsStudent(page);
    await expect
      .poll(
        async () => (await page.request.get('/api/v1/member/info')).status(),
        {
          timeout: 30_000,
        }
      )
      .toBe(200);
    await ensureFreshAttempt(page, COACH_CHALLENGE_ID);
    await mockAiConsentGranted(page);
    await openSolvePage(page, COACH_CHALLENGE_ID);
    await expect(page.getByTestId('solution-drawing-surface')).toBeVisible();

    // presign 단계를 강제 실패시켜 업로드 실패를 재현(S3까지 갈 필요 없음).
    await page.route('**/api/v1/common/media/presign-batch', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'mock presign failure' }),
      })
    );

    const messagesRequest: { body: AiCoachMessagesRequestBody | null } = {
      body: null,
    };
    await page.route(
      '**/api/v1/common/ai-coaching-sessions/*/messages',
      async (route) => {
        if (route.request().method() === 'POST') {
          messagesRequest.body = route.request().postDataJSON();
        }
        await route.continue();
      }
    );

    const surface = page.getByTestId('solution-drawing-surface');
    await expect(surface).toBeVisible();
    await drawDiagonalStroke(page, surface);

    await openAiAsk(page);
    await page.getByTestId('ai-coach-message-input').fill('이 문제 힌트 줘');
    await page.getByTestId('ai-coach-send-button').click();

    // 무음 삼킴 금지(A-2) — 실패 토스트가 노출된다.
    await expect(
      page.getByText('풀이 이미지 전송에 실패했어요. 다시 시도해 주세요.')
    ).toBeVisible({ timeout: 20_000 });

    // 이미지 없이 AI를 조용히 부르지 않는다 — 명시 확인(재시도/스킵) UI가 뜬다.
    await expect(
      page.getByTestId('ai-coach-upload-retry-button')
    ).toBeVisible();
    const skipImageButton = page.getByTestId(
      'ai-coach-send-without-image-button'
    );
    await expect(skipImageButton).toBeVisible();

    // "그냥 질문만 보낼게요" 명시 동의 후에만 이미지 없이 진행된다.
    await skipImageButton.click();

    await expect
      .poll(() => messagesRequest.body, { timeout: 15_000 })
      .not.toBeNull();
    expect(messagesRequest.body?.studentSolutionImageMediaId).toBeUndefined();
  });
});

// ─── 코치 이어하기 (회장 지시 2026-08-09) ───
// "코치 켰다가 나가면 채팅 이어서 해야지 않겠어?"
//
// 이전에는 코치를 한 번 켜면 그 시도가 코칭 상태로 남고, 시도 생성이 "이어 풀기"라
// 같은 시도를 계속 돌려주는 바람에 코치가 영구히 409 로 거절당했다. 오답을 다시 풀
// 때야말로 코치가 필요한데 바로 그때 막히던 구조다. 그 회귀를 여기서 지킨다.
test.describe('AI 코치 — 이어하기', () => {
  test.setTimeout(90_000);

  test.beforeEach(async ({}, testInfo) => {
    test.skip(
      !['devremote', 'coach'].includes(testInfo.project.name),
      '실제 API 시도 상태를 쓰는 코치 검사는 격리된 coach 또는 devremote 프로젝트에서만 실행한다.'
    );
  });

  test('코치를 켜고 나갔다 돌아와도 하던 대화가 그대로 이어진다', async ({
    page,
  }) => {
    const mark = `이어하기 검증 ${Date.now()}`;

    await loginAsStudent(page);
    await ensureFreshAttempt(page, RESUME_CHALLENGE_ID);
    await openSolvePage(page, RESUME_CHALLENGE_ID);
    await openAiAsk(page);

    // 화면에 말풍선이 뜨는 것만 보고 넘어가면 안 된다. 그건 서버 응답 전에 먼저
    // 그려지는 것이라, 저장이 끝나기 전에 화면을 떠나면 남을 대화가 없다.
    // 실제로 전체 스위트를 이어 돌릴 때 그 경합으로 실패했다(2026-08-09 실측).
    // 서버가 저장을 마쳤다는 응답을 받은 뒤에 떠난다.
    const messageSaved = page.waitForResponse(
      (response) =>
        response.url().includes('/ai-coaching-sessions/') &&
        response.url().endsWith('/messages') &&
        response.request().method() === 'POST' &&
        response.status() < 400,
      { timeout: 60_000 }
    );
    await page.getByTestId('ai-coach-message-input').fill(mark);
    await page.getByTestId('ai-coach-send-button').click();
    await expect(page.getByText(mark)).toBeVisible({ timeout: 30_000 });
    await messageSaved;

    // 화면을 떠났다가 같은 문제로 돌아온다.
    await page.goto(PUBLIC.CHALLENGES.LIST);
    await openSolvePage(page, RESUME_CHALLENGE_ID);

    // 승인 FDD F-01은 재진입만으로 기존 세션 상태를 읽지 않는다. 첫 마디는
    // 시도·세션을 만들지 않는 읽기 전용 조회이므로, 과거 대화도 아직 보이면 안 된다.
    await openAiAsk(page);
    await expect(page.getByText(mark)).toBeHidden();

    // 학생이 실제 메시지를 보낸 뒤에만 기존 활성 세션을 이어 열고 history를
    // 복원한다. 이 시점에는 내가 아까 쓴 말이 다시 보여야 한다.
    await page
      .getByTestId('ai-coach-message-input')
      .fill(`이어서 질문 ${Date.now()}`);
    await page.getByTestId('ai-coach-send-button').click();
    await expect(page.getByText(mark)).toBeVisible({ timeout: 20_000 });
  });
});
