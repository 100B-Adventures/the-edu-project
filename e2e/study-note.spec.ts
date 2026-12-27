import { PRIVATE } from '@/shared/constants';
import { expect, test } from '@playwright/test';

import { findOwnedStudyRoomId, loginAsTeacher } from './helpers/auth';

// teacher account
// NOTE: test.describe.serial을 사용해 생성 → 수정 → 삭제 순서로 실행합니다.
// 생성한 스터디노트 ID를 이후 테스트에서 공유하며, 테스트 후 자동 정리됩니다.
test.describe.serial('스터디노트 CRUD', () => {
  // 저장한 노트를 다시 여는 '수업노트' 화면은 오독공 셸·조각 1 이 켜진 빌드에만 있다(꺼지면 /lesson 이 404).
  test.skip(
    process.env.MVP_H_EVIDENCE_PHASE === 'off',
    '셸 전용: 셸 켜짐 단계에서 돈다.'
  );
  test.setTimeout(60_000);

  let studyRoomId: number;

  let noteTitle: string;
  let noteId: number;

  test.beforeEach(async ({ page }) => {
    await loginAsTeacher(page);
    studyRoomId = await findOwnedStudyRoomId(page);
  });

  /* ─────────────────────────────────────────────────────
   * 스터디노트 생성
   * ────────────────────────────────────────────────────*/
  test('제목, 내용, 공개범위를 입력하여 스터디노트를 생성할 수 있다', async ({
    page,
  }) => {
    await page.goto(PRIVATE.NOTE.CREATE(studyRoomId));

    noteTitle = `E2E 테스트 수업노트-${Date.now()}`;
    await page.getByTestId('note-title-input').fill(noteTitle);

    await page.getByTestId('note-visibility-trigger').click();
    await page.getByTestId('note-visibility-TEACHER_ONLY').click();

    const contentEditor = page.locator('.ProseMirror').first();
    await contentEditor.click();
    await page.keyboard.type('E2E 테스트 수업 내용입니다.');

    await expect(page.getByTestId('note-submit-button')).toBeEnabled();
    await page.getByTestId('note-submit-button').click();

    await page.waitForURL(`**${PRIVATE.NOTE.LIST(studyRoomId)}`);

    // 노트 탭은 강의 목록만 보인다(DD-04, e7d7518323). 선생님이 저장한 수업노트를 다시 여는 길은
    // '수업노트' 화면(/lesson)에서 그 날짜 줄을 펼치고 '판서 사진과 요점 추가' 를 누르는 것이다.
    await page.goto(PRIVATE.ROOM.LESSON(studyRoomId));
    const day = page
      .getByTestId('lesson-day')
      .filter({ hasText: noteTitle })
      .first();
    await expect(day).toBeVisible({ timeout: 30_000 });
    const summary = day.getByTestId('lesson-day-summary');
    if ((await summary.getAttribute('aria-expanded')) === 'false') {
      await summary.click();
    }
    await day.getByTestId('lesson-add-photo').click();
    await page.waitForURL(/\/note\/\d+\/edit$/);
    await expect(page.getByTestId('note-title-input')).toHaveValue(noteTitle, {
      timeout: 30_000,
    });

    noteId = Number(page.url().match(/\/note\/(\d+)\/edit$/)![1]);
  });

  /* ─────────────────────────────────────────────────────
   * 스터디노트 제목 수정
   * ────────────────────────────────────────────────────*/
  test('스터디노트 제목을 수정할 수 있다', async ({ page }) => {
    await page.goto(PRIVATE.NOTE.DETAIL(studyRoomId, noteId));

    await page.getByTestId('note-menu-button').click();
    await page.getByTestId('note-edit-menu-item').click();

    await page.waitForURL(`**${PRIVATE.NOTE.EDIT(studyRoomId, noteId)}`);

    await expect(page.getByTestId('note-title-input')).not.toHaveValue('', {
      timeout: 10_000,
    });

    const titleInput = page.getByTestId('note-title-input');
    await titleInput.clear();
    // 같은 스터디룸에 같은 제목이 있으면 서버가 DUPLICATED_TEACHING_NOTE_TITLE 로 거절해
    // 편집 화면에 머문다. 이전 실행이 남긴 노트와 겹치지 않게 제목을 매번 새로 만든다.
    await titleInput.fill(`수정된 E2E 수업노트-${Date.now()}`);

    await expect(page.getByTestId('note-submit-button')).toBeEnabled();
    await page.getByTestId('note-submit-button').click();

    await page.waitForURL(`**${PRIVATE.NOTE.DETAIL(studyRoomId, noteId)}`);
    await expect(page).toHaveURL(PRIVATE.NOTE.DETAIL(studyRoomId, noteId));
  });

  /* ─────────────────────────────────────────────────────
   * 스터디노트 삭제
   * ────────────────────────────────────────────────────*/
  test('스터디노트를 삭제하면 목록으로 이동한다', async ({ page }) => {
    await page.goto(PRIVATE.NOTE.DETAIL(studyRoomId, noteId));

    await page.getByTestId('note-menu-button').click();
    await page.getByTestId('note-delete-menu-item').click();

    await expect(
      page.getByTestId('studyroom-delete-confirm-button')
    ).toBeVisible();
    await page.getByTestId('studyroom-delete-confirm-button').click();

    await expect(
      page.getByTestId('studyroom-delete-success-button')
    ).toBeVisible();
    await page.getByTestId('studyroom-delete-success-button').click();

    await page.waitForURL(`**${PRIVATE.NOTE.LIST(studyRoomId)}`);
    await expect(page).toHaveURL(PRIVATE.NOTE.LIST(studyRoomId));
  });
});
