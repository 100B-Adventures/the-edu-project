import { renderWithProviders } from '@/tests/utils';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  RESULT_POLL_LIMIT,
  RESULT_POLL_MS,
} from '../hooks/use-level-result-poll';
import { LevelResultReport } from './level-result-report';
import { LevelTestPage } from './level-test-page';

const mocks = vi.hoisted(() => ({
  myLevelTests: vi.fn(),
  startLevel: vi.fn(),
  levelProblems: vi.fn(),
  uploadLevelHandwriting: vi.fn(),
  answerLevel: vi.fn(),
  createGuestDeclaration: vi.fn(),
  submitLevel: vi.fn(),
  levelResult: vi.fn(),
  publicCatalog: vi.fn(),
  issueLevelShareLink: vi.fn(),
}));

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: mocks,
}));
vi.mock('../api/backend-extras', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/backend-extras')>()),
  backendExtras: { myLevelTests: mocks.myLevelTests },
}));
vi.mock('../hooks/use-sales-offers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-sales-offers')>()),
  useSalesOffers: () => ({
    data: {
      program: { courseId: 3, productId: 9, price: 280000 },
      ebook: null,
    },
    loading: false,
    error: false,
    reload: vi.fn(),
  }),
}));

// 시안 3.1.9 form: 칩 여러 개를 서버의 글자 네 칸에 접어 보낸다(model/level-form.ts).
const startInput = {
  privacyConsent: true,
  aiConsent: false,
  schoolLevel: '고2',
  currentGrade: '입력 안 함',
  goal: '2등급',
  worry: '시간이 모자람 / 계산에서 자주 막혀요',
};

const problems = [
  {
    problemSetId: 11,
    problemRef: 'LEVEL-1',
    prompt: '2x + 3 = 11일 때 x의 값은?',
    imageUrl: null,
    choices: ['2', '3', '4', '5'],
    point: 10,
    submittedAnswer: null,
    handwritingMediaId: null,
  },
  {
    problemSetId: 12,
    problemRef: 'LEVEL-2',
    prompt: '함수 f(x) = x² - 1일 때 f(3)의 값은?',
    imageUrl: null,
    choices: ['6', '7', '8', '9'],
    point: 10,
    submittedAnswer: null,
    handwritingMediaId: null,
  },
  {
    problemSetId: 13,
    problemRef: 'LEVEL-3',
    prompt: '파란 공일 확률은?',
    imageUrl: null,
    choices: ['2/5', '3/5', '1/2', '3/2'],
    point: 10,
    submittedAnswer: null,
    handwritingMediaId: null,
  },
] as const;

const getSubmittedAnswerRadios = () => {
  const radios = screen.getAllByRole('radio');
  const first = radios[2];
  const second = radios[6];
  const third = radios[9];
  if (!first || !second || !third) {
    throw new Error('세 문제의 제출 답안 라디오가 모두 필요합니다.');
  }
  return { first, second, third };
};

const enterProfile = async () => {
  for (const checkbox of (await screen.findAllByRole('checkbox')).slice(0, 3)) {
    fireEvent.click(checkbox);
  }
  fireEvent.click(
    screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
  );
  fireEvent.click(screen.getByRole('button', { name: '2등급' }));
  fireEvent.click(screen.getByRole('button', { name: '고2' }));
  fireEvent.click(screen.getByRole('button', { name: '시간이 모자람' }));
  fireEvent.change(screen.getByLabelText('고민 더 쓰기'), {
    target: { value: '계산에서 자주 막혀요' },
  });
  fireEvent.click(screen.getByLabelText(/개인정보 처리에 동의/));
  fireEvent.click(
    screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
  );
};

const uploadAllAndOpenDeclaration = async () => {
  // 시안 probs: 문제 세 개가 한 화면에 쌓인다. 필기 셋을 올리면 '3/3 올림 · 다음' 이 열린다.
  const inputs = screen.getAllByLabelText(/번 필기 PNG/);
  inputs.forEach((input, index) => {
    fireEvent.change(input, {
      target: {
        files: [
          new File([`png-${index}`], `solution-${index + 1}.png`, {
            type: 'image/png',
          }),
        ],
      },
    });
  });
  await waitFor(() => expect(screen.getAllByText('✓ 올림')).toHaveLength(3));
  fireEvent.click(screen.getByRole('button', { name: '3/3 올림 · 다음' }));
  // 3.1.9 AC-83c·83g: 실전편 사진 단계의 단일 버튼이 바로 제출한다(선언 단계 없음).
  expect(
    screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
  ).toBeVisible();
};

describe('MVP-H 조각 3 레벨 테스트 S5/S6', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mocks.startLevel.mockResolvedValue({
      testId: 7,
      currentStep: 1,
      status: 'IN_PROGRESS',
      problemSetIds: [11, 12, 13],
      answers: {},
    });
    mocks.levelProblems.mockResolvedValue({
      testId: 7,
      currentStep: 1,
      status: 'IN_PROGRESS',
      problems,
    });
    mocks.publicCatalog.mockResolvedValue(null);
    mocks.issueLevelShareLink.mockResolvedValue({
      code: 'MIN3K',
      url: '/t/MIN3K',
    });
    mocks.uploadLevelHandwriting.mockResolvedValue(501);
    mocks.answerLevel.mockResolvedValue(undefined);
    mocks.createGuestDeclaration.mockResolvedValue({ id: 1 });
    mocks.submitLevel.mockResolvedValue({
      testId: 7,
      resultCode: 'REVIEWING',
      summary: '선생님 확인 중',
      status: 'WAITING_TEACHER',
      benefitKind: 'NONE',
      disclaimer:
        '이 결과는 학습 방향을 돕는 참고 자료이며, 선생님 확인 후 최종 안내됩니다.',
      report: null,
    });
  });

  test('T-LT-GUEST-NOHISTORY 비회원 안내 화면은 로그인 학생 전용 지난 기록 주소를 부르지 않는다(로그인 이동 오류 방지)', async () => {
    renderWithProviders(<LevelTestPage />);
    await screen.findByRole('button', { name: '0/3 · 셋 다 맞으면 시작' });
    expect(mocks.myLevelTests).not.toHaveBeenCalled();
  });

  test('T-LT-13 세 줄 확인 전에는 시작이 닫히고 시안에 없는 보조 버튼은 없다', async () => {
    renderWithProviders(<LevelTestPage />);

    expect(
      await screen.findByRole('button', { name: '0/3 · 셋 다 맞으면 시작' })
    ).toBeDisabled();
    expect(
      screen.queryByRole('link', { name: '전자책부터 둘러보기' })
    ).toBeNull();
    expect(screen.queryByRole('link', { name: '고민 상담 보기' })).toBeNull();
  });

  test('T-LT-L8-1 서버가 준 기수 이름만 알약에 그리고 정원·시작일 글은 없다(12-21 결정)', async () => {
    mocks.publicCatalog.mockResolvedValue({
      ebookCourseId: null,
      program58CourseId: 3,
      cohortLabel: '2기',
    });
    renderWithProviders(<LevelTestPage />);
    const badge = await screen.findByTestId('level-cohort-badge');
    // 알약은 서버 응답 전에 기본값(1기)으로 먼저 그려진다. 서버 이름이 반영될 때까지 기다린다.
    await waitFor(() => expect(badge).toHaveTextContent(/^2기$/));
    expect(screen.queryByText(/정원|\d+\/\d+ 시작/)).toBeNull();
  });

  test('T-LT-D5 첫 화면 설명 글 색은 시안 .lead(ink-2)다', async () => {
    renderWithProviders(<LevelTestPage />);
    expect(
      await screen.findByText(/성적을 넣으면 현재 수준에 맞춘/)
    ).toHaveClass('text-gray-10');
  });

  test('T-LT-L8-2 서버가 답하지 못해도 알약 자리는 기본 1기로 채운다', async () => {
    mocks.publicCatalog.mockResolvedValue(null);
    renderWithProviders(<LevelTestPage />);
    await screen.findByRole('button', { name: '0/3 · 셋 다 맞으면 시작' });
    expect(screen.getByTestId('level-cohort-badge')).toHaveTextContent(/^1기$/);
  });

  test('T-LT-2 시작 뒤 실제 문제 본문과 보기 세 묶음을 보여 준다', async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();

    await waitFor(() =>
      expect(mocks.startLevel).toHaveBeenCalledWith(startInput)
    );
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    expect(screen.getByText(problems[1].prompt)).toBeVisible();
    expect(screen.getByText(problems[2].prompt)).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(12);
    expect(screen.getByText('2 / 3 · 고2 · 목표 2등급 맞춤')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: '나에게 맞춘 문제 3개' })
    ).toHaveClass('shell:text-odok-level-title');
    expect(
      screen.getByRole('button', { name: '0/3 올림 · 다음' })
    ).toBeDisabled();
    expect(screen.queryByLabelText('공부 의지 선언')).not.toBeInTheDocument();
  });

  test('T-ELM-LV5 문제 세 개가 한 화면에 쌓이고 올린 수가 다음 버튼에 보인다(A029·A213), 이전은 정보 입력으로', async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    expect(screen.getByText(problems[1].prompt)).toBeVisible();
    expect(screen.getByText(problems[2].prompt)).toBeVisible();
    expect(
      screen.getByRole('button', { name: '0/3 올림 · 다음' })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '이전' }));
    expect(
      screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
    ).toBeVisible();
  });

  test('T-EDG-LVL-2 같은 게스트의 저장 답안과 필기를 새로 만들지 않고 재개한다', async () => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({
        testId: 7,
        drafts: {
          11: {
            selectedAnswer: '4',
            elapsedSeconds: 37,
            handwritingMediaId: 501,
          },
        },
      })
    );
    renderWithProviders(<LevelTestPage />);

    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    expect(mocks.startLevel).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: '4' })).toBeChecked();
    expect(screen.getByText('✓ 올림')).toBeVisible();
    expect(screen.getByRole('button', { name: '다시 올리기' })).toBeEnabled();
  });

  test('T-EDG-LVL-2 문제 조회 실패는 같은 세션으로 다시 불러와 복구한다', async () => {
    mocks.levelProblems
      .mockRejectedValueOnce(new Error('temporary failure'))
      .mockResolvedValueOnce({
        testId: 7,
        currentStep: 1,
        status: 'IN_PROGRESS',
        problems,
      });
    renderWithProviders(<LevelTestPage />);
    await enterProfile();

    expect(await screen.findByText('문제를 불러오지 못했어요')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '문제 다시 불러오기' }));
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    expect(mocks.startLevel).toHaveBeenCalledTimes(1);
    expect(mocks.levelProblems).toHaveBeenCalledTimes(2);
  });

  test('T-EDG-LVL-EXPIRED 만료된 게스트 세션은 이전 답안을 섞지 않고 새 시작을 안내한다', async () => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 7, drafts: {} })
    );
    mocks.levelProblems.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 404,
        data: { errorCode: 'LEVEL_TEST_NOT_FOUND' },
      },
    });
    renderWithProviders(<LevelTestPage />);

    expect(
      await screen.findByText('이전 테스트를 이어갈 수 없어요')
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '새 레벨 테스트 시작' })
    ).toBeEnabled();
    expect(window.localStorage.getItem('odokgong.level.resume-v1')).toBeNull();
  });

  test('T-LT-UPLOAD PNG 업로드 실패 뒤 같은 파일 재시도로 복구한다', async () => {
    mocks.uploadLevelHandwriting
      .mockRejectedValueOnce(new Error('upload failed'))
      .mockResolvedValueOnce(501);
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();

    const file = new File(['png'], 'solution.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('1번 필기 PNG'), {
      target: { files: [file] },
    });
    expect(
      await screen.findByText(
        '필기 이미지를 올리지 못했어요. 답안은 그대로 남아 있어요.'
      )
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '다시 올리기' }));

    expect(await screen.findByText('solution.png')).toBeVisible();
    expect(screen.getByText('✓ 올림')).toBeVisible();
    expect(mocks.uploadLevelHandwriting).toHaveBeenCalledTimes(2);
  });

  test('T-LT-INVALID PNG가 아닌 파일은 API를 부르지 않고 거절한다', async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();

    fireEvent.change(screen.getByLabelText('1번 필기 PNG'), {
      target: {
        files: [new File(['jpg'], 'solution.jpg', { type: 'image/jpeg' })],
      },
    });

    expect(
      await screen.findByText('필기 이미지는 PNG 파일만 올릴 수 있어요.')
    ).toBeVisible();
    expect(mocks.uploadLevelHandwriting).not.toHaveBeenCalled();
  });

  test('T-LT-6 세 답안 제출 뒤 확정 등급 대신 teacher-review 안전 결과를 보여 준다', async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();

    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    expect(
      await screen.findByText('선생님이 직접 보고 알려 드려요')
    ).toBeVisible();
    expect(
      screen.getByText(
        '이 결과는 학습 방향을 돕는 참고 자료이며, 선생님 확인 후 최종 안내됩니다.'
      )
    ).toBeVisible();
    expect(mocks.answerLevel).toHaveBeenCalled();
  });

  test('T-LT-APPLY 결과 → 결과 공유 → 선생님 확인 보기(신청·결제 단계) → 결제하고 시작하기가 상품 결제로 간다', async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );
    fireEvent.click(await screen.findByRole('button', { name: '결과 공유' }));
    expect(await screen.findByTestId('level-share')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '선생님 확인 보기' }));
    expect(screen.getByText('함께 58일 가 봐요')).toBeVisible();
    expect(
      screen.getByTestId('level-step-ok').getAttribute('aria-current')
    ).toBe('step');
    expect(
      screen.getByRole('link', { name: '결제하고 시작하기' })
    ).toHaveAttribute('href', '/checkout?courseId=3&productId=9');
    fireEvent.click(screen.getByRole('button', { name: '결과로' }));
    expect(
      await screen.findByText('선생님이 직접 보고 알려 드려요')
    ).toBeVisible();
  });

  test('T-LT-SHARE 공유 화면: 코드 복사·할인 상태 문구·링크에 ref, 단계 줄에서 결과로 돌아간다(A033·A228·A212)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
    });
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );
    fireEvent.click(await screen.findByRole('button', { name: '결과 공유' }));
    expect(
      await screen.findByText(
        '친구가 이 링크로 레벨 테스트를 마치면 할인이 확정돼요'
      )
    ).toBeVisible();
    expect(screen.getByText('혜택은 곧 알려드려요')).toBeVisible();
    expect(await screen.findByTestId('level-share-code')).toHaveTextContent(
      'MIN3K'
    );
    expect(screen.getByTestId('level-share-link')).toHaveTextContent(
      'ref=MIN3K'
    );
    fireEvent.click(screen.getByRole('button', { name: '코드 복사' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('MIN3K'));
    expect(await screen.findByTestId('level-share-status')).toHaveTextContent(
      '코드를 복사했어요 · MIN3K'
    );
    fireEvent.click(screen.getByRole('button', { name: '카카오톡' }));
    expect(
      await screen.findByText(/카카오톡으로 보낼 준비를 했어요/)
    ).toBeVisible();
    expect(screen.queryByText(/카카오톡로/)).toBeNull();
    fireEvent.click(screen.getByTestId('level-step-go-result'));
    expect(
      await screen.findByText('선생님이 직접 보고 알려 드려요')
    ).toBeVisible();
  });

  test('T-LT-REPORT 승인 시안의 제목, 네 칸 요약, 영역 4칸, 처방 4구간, 레이더와 풀이 영역을 보여 준다', async () => {
    mocks.submitLevel.mockResolvedValue({
      testId: 7,
      resultCode: 'GRADED',
      summary: "조건 '반드시' 표시를 놓쳤어요",
      status: 'DONE',
      benefitKind: 'NONE',
      disclaimer: '선생님 확인 전 참고 결과예요.',
      report: {
        totalScore: 20,
        gauge: [
          { name: 'LEVEL-1', score: 10 },
          { name: 'LEVEL-2', score: 10 },
          { name: 'LEVEL-3', score: 0 },
        ],
        sections: [
          { name: 'LEVEL-1', score: 10, comment: '방정식 풀이를 확인했어요.' },
          { name: 'LEVEL-2', score: 10, comment: '함수 계산을 확인했어요.' },
          { name: 'LEVEL-3', score: 0, comment: '확률 풀이를 다시 확인해요.' },
        ],
        styleComment: '식을 먼저 적고 계산을 이어 가는 습관이 보여요.',
        disclaimer: 'AI 보조 분석이며 선생님 확인 전 참고 자료예요.',
        habits: [
          {
            key: 'concept',
            grade: 'A-',
            comment: '개념을 식으로 설명했어요.',
          },
          {
            key: 'finish',
            grade: 'B',
            comment: '풀이를 마지막 단계까지 이어 갔어요.',
          },
          {
            key: 'condition',
            grade: 'C+',
            comment: '조건 하나를 다시 확인하면 좋아요.',
          },
          {
            key: 'note',
            grade: 'C',
            comment: '계산 줄을 나누어 적어 보세요.',
          },
        ],
        expectedGrade: 3,
        targetGrade: 2,
        confidence: 82,
        handwritingImageUrl: 'https://media.example/solution.png',
      },
    });
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();

    fireEvent.change(screen.getByLabelText('1번 필기 PNG'), {
      target: {
        files: [new File(['png'], 'solution.png', { type: 'image/png' })],
      },
    });
    expect(await screen.findByText('solution.png')).toBeVisible();

    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    const remainingUploads = screen.getAllByLabelText(/번 필기 PNG/).slice(1);
    remainingUploads.forEach((input, index) => {
      fireEvent.change(input, {
        target: {
          files: [
            new File([`png-${index}`], `solution-${index + 2}.png`, {
              type: 'image/png',
            }),
          ],
        },
      });
    });
    await waitFor(() => expect(screen.getAllByText('✓ 올림')).toHaveLength(3));
    fireEvent.click(screen.getByRole('button', { name: '3/3 올림 · 다음' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    expect(await screen.findByText(/참고 점수 20점/)).toBeVisible();
    // 풀이 사진은 AI 에 가지 않으므로 사진을 분석했다고 말하지 않는다.
    expect(screen.getByText('AI 학습 리포트')).toBeVisible();
    expect(screen.queryByText(/실제 풀이 \d장 분석/)).toBeNull();
    // 시안 level.html resA: 큰 제목은 "지금 + 진단 한 줄", 그 아래 네 칸(PRD AC-83d)
    expect(
      screen.getByRole('heading', {
        name: /지금(은)? ?조건 '반드시' 표시를 놓쳤어요/,
      })
    ).toBeVisible();
    expect(screen.getByText('현재 위치')).toBeVisible();
    expect(screen.getByText('58일 목표')).toBeVisible();
    expect(screen.getByText('강점')).toBeVisible();
    expect(screen.getByText('우선 처방')).toBeVisible();
    expect(screen.getByText('3등급')).toBeVisible();
    expect(screen.getByText('2등급')).toBeVisible();
    expect(screen.getByText('A- 개념')).toBeVisible();
    expect(screen.getByText('C 노트')).toBeVisible();
    expect(screen.getByText(/AI 신뢰도 82%/)).toBeVisible();
    expect(screen.getByText('영역별 진단')).toBeVisible();
    expect(screen.getByText('58일 처방 타임라인')).toBeVisible();
    expect(screen.getAllByTestId('level-result-plan-phase')).toHaveLength(4);
    const habitCards = screen.getAllByTestId('level-result-habit-card');
    expect(habitCards).toHaveLength(4);
    expect(
      habitCards.map(
        (card) => within(card).getByRole('heading', { level: 3 }).textContent
      )
    ).toEqual(['개념 설명', '풀이 완결', '조건 읽기', '노트 습관']);
    expect(
      habitCards.map(
        (card) => within(card).getByText(/^(A-|B|C\+|C)$/).textContent
      )
    ).toEqual(['A-', 'B', 'C+', 'C']);
    expect(screen.getByTestId('level-result-radar')).toBeVisible();
    expect(screen.getByTestId('level-result-radar-values')).toBeVisible();
    expect(screen.getByText('AI가 내 풀이에서 찾은 근거')).toBeVisible();
    expect(document.body.textContent).not.toContain('API');
    expect(screen.queryByText('미제공')).not.toBeInTheDocument();
    expect(screen.queryByText('\u2014')).not.toBeInTheDocument();
    expect(
      screen.queryByText('선생님 확인 뒤 알려 드려요')
    ).not.toBeInTheDocument();
    expect(screen.getByText('개념을 식으로 설명했어요.')).toBeVisible();
    expect(screen.getByText('확률 풀이를 다시 확인해요.')).toBeVisible();
    expect(
      screen.getByText('식을 먼저 적고 계산을 이어 가는 습관이 보여요.')
    ).toBeVisible();
    expect(
      screen.getByTestId('level-result-handwriting-image')
    ).toHaveAttribute('src', 'https://media.example/solution.png');
    expect(
      screen.getByText('AI 보조 분석이며 선생님 확인 전 참고 자료예요.')
    ).toBeVisible();
  });

  test('T-LT-REPORT-EMPTY 구조화 채점 필드가 없으면 가짜 값 없이 기존 빈 상태를 유지한다', () => {
    renderWithProviders(
      <LevelResultReport
        hasHandwriting={false}
        report={{
          totalScore: 20,
          gauge: [],
          sections: [],
          styleComment: '풀이를 확인하고 있어요.',
          disclaimer: '선생님 확인 전 참고 결과예요.',
        }}
      />
    );

    // 네 칸(위치·목표·강점·처방) + 영역 카드 네 장
    expect(screen.getAllByText('\u2014')).toHaveLength(8);
    expect(screen.getAllByText('선생님 확인 뒤 알려 드려요')).toHaveLength(4);
    expect(
      screen.queryByTestId('level-result-radar-values')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('level-result-handwriting-empty')).toBeVisible();
  });

  test('T-LT-REPORT-MISSING DONE인데 report가 없으면 가짜 점수 대신 안전 상태를 보인다', async () => {
    mocks.submitLevel.mockResolvedValue({
      testId: 7,
      resultCode: 'GRADED',
      summary: '학습 방향 분석 완료',
      status: 'DONE',
      benefitKind: 'NONE',
      disclaimer: '선생님 확인 전 참고 결과예요.',
      report: null,
    });
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();

    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    expect(
      await screen.findByText('상세 결과를 불러오지 못했어요')
    ).toBeVisible();
    expect(screen.queryByText(/총점 \d+점/)).not.toBeInTheDocument();
  });

  test('T-LT-REPORT-ERROR 결과 요청 실패는 선택 답안을 남기고 가짜 report를 그리지 않는다', async () => {
    mocks.submitLevel.mockRejectedValue(new Error('result failed'));
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();

    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    expect(
      await screen.findByText(
        '답안을 접수하지 못했어요. 작성한 내용은 이 기기에 남아 있어요.'
      )
    ).toBeVisible();
    expect(radios.first).toBeChecked();
    expect(radios.second).toBeChecked();
    expect(radios.third).toBeChecked();
    expect(screen.queryByText(/총점 \d+점/)).not.toBeInTheDocument();
  });

  test('T-LT-D6 접수가 끝난 테스트의 결과 조회가 실패하면 문제 화면이 아니라 결과 자리에서 다시 시도한다', async () => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 7, drafts: {} })
    );
    mocks.levelProblems.mockResolvedValue({
      testId: 7,
      currentStep: 3,
      status: 'SUBMITTED',
      problems,
    });
    mocks.levelResult
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValue({
        testId: 7,
        resultCode: 'REVIEWING',
        summary: '선생님 확인 중',
        status: 'WAITING_TEACHER',
        benefitKind: 'NONE',
        disclaimer: '참고 자료예요.',
        report: null,
      });
    renderWithProviders(<LevelTestPage />);

    expect(await screen.findByTestId('level-load-failed')).toBeVisible();
    expect(screen.queryByText(problems[0].prompt)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(
      await screen.findByRole('button', { name: '결과 공유' })
    ).toBeVisible();
    expect(screen.queryByTestId('level-load-failed')).toBeNull();
  });

  test('T-LT-D7 58일 처방으로 시작하기는 코스 상세가 아니라 58일 판매 화면으로 간다', async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    expect(
      await screen.findByRole('link', { name: '58일 처방으로 시작하기' })
    ).toHaveAttribute('href', '/program');
  });

  test('T-LT-N2 접수 뒤 새로고침에서 문제 조회가 실패해도 다시 시도가 결과를 읽는다', async () => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 7, drafts: {} })
    );
    mocks.levelProblems
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValue({
        testId: 7,
        currentStep: 3,
        status: 'SUBMITTED',
        problems,
      });
    mocks.levelResult.mockResolvedValue({
      testId: 7,
      resultCode: 'REVIEWING',
      summary: '선생님 확인 중',
      status: 'WAITING_TEACHER',
      benefitKind: 'NONE',
      disclaimer: '참고 자료예요.',
      report: null,
    });
    renderWithProviders(<LevelTestPage />);

    expect(
      await screen.findByText('이전 레벨 테스트를 이어오지 못했어요')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(
      await screen.findByRole('button', { name: '결과 공유' })
    ).toBeVisible();
    expect(mocks.levelResult).toHaveBeenCalledWith(7);
  });

  test('T-LT-N3 계속 실패하면 횟수를 알리고 나갈 길을 주며, 서버 오류에는 인터넷 탓을 하지 않는다', async () => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 7, drafts: {} })
    );
    mocks.levelProblems.mockResolvedValue({
      testId: 7,
      currentStep: 3,
      status: 'SUBMITTED',
      problems,
    });
    mocks.levelResult.mockRejectedValue(new Error('500'));
    renderWithProviders(<LevelTestPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).not.toHaveTextContent('인터넷');
    expect(screen.getByRole('link', { name: '카카오톡 문의' })).toHaveAttribute(
      'href',
      'https://pf.kakao.com/_LMcpn'
    );
    expect(screen.getByRole('link', { name: '처음 화면으로' })).toHaveAttribute(
      'href',
      '/'
    );
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        '2번 시도했지만 불러오지 못했어요'
      )
    );
  });

  const openSubmitted = (aiState: string) => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 7, drafts: {} })
    );
    mocks.levelProblems.mockResolvedValue({
      testId: 7,
      currentStep: 3,
      status: 'SUBMITTED',
      problems,
    });
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 7, drafts: {} })
    );
    mocks.levelProblems.mockResolvedValue({
      testId: 7,
      currentStep: 3,
      status: 'SUBMITTED',
      problems,
    });
    return {
      testId: 7,
      resultCode: 'REVIEWING',
      summary: '선생님이 답안을 확인하고 있어요.',
      status: 'WAITING_TEACHER',
      benefitKind: 'NONE',
      disclaimer: '참고 자료예요.',
      report: null,
      aiState,
    };
  };

  test('T-LT-D5-1 AI 동의를 안 한 결과는 평가가 늦다고 말하지 않는다', async () => {
    mocks.levelResult.mockResolvedValue(openSubmitted('NOT_REQUESTED'));
    renderWithProviders(<LevelTestPage />);

    expect(
      await screen.findByText('AI 분석에 동의하지 않아 선생님이 직접 봐요')
    ).toBeVisible();
    expect(document.body.textContent).not.toContain('늦어져');
  });

  test('T-LT-D5-2 실패한 평가는 마치지 못했다고 말한다', async () => {
    mocks.levelResult.mockResolvedValue(openSubmitted('FAILED'));
    renderWithProviders(<LevelTestPage />);

    expect(await screen.findByText('AI 평가를 마치지 못했어요')).toBeVisible();
  });

  test('T-LT-D4 분석 중에 새로고침하면 끝날 때까지 다시 읽고, 상한 뒤에는 멈추고 안내한다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mocks.levelResult.mockResolvedValue(openSubmitted('PENDING'));
      renderWithProviders(<LevelTestPage />);
      expect(
        await screen.findByText('분석이 끝나면 여기에 결과가 나와요')
      ).toBeVisible();

      for (let i = 0; i < RESULT_POLL_LIMIT; i += 1) {
        await act(() => vi.advanceTimersByTimeAsync(RESULT_POLL_MS));
      }
      expect(await screen.findByText('아직 분석 중이에요')).toBeVisible();
      const reads = mocks.levelResult.mock.calls.length;
      expect(reads).toBe(RESULT_POLL_LIMIT + 1);
      await act(() => vi.advanceTimersByTimeAsync(RESULT_POLL_MS * 3));
      expect(mocks.levelResult).toHaveBeenCalledTimes(reads);

      mocks.levelResult.mockResolvedValue({
        ...openSubmitted('FAILED'),
        aiState: null,
        status: 'DONE',
      });
      fireEvent.click(screen.getByRole('button', { name: '다시 확인' }));
      await act(() => vi.advanceTimersByTimeAsync(RESULT_POLL_MS));
      expect(
        await screen.findByText('상세 결과를 불러오지 못했어요')
      ).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  const submitThree = async () => {
    renderWithProviders(<LevelTestPage />);
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );
  };
  const offline = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK);

  test('T-LT-M3 접수한 테스트의 결과가 404 면 서버에 안 보냈다고 말하지 않는다', async () => {
    mocks.levelResult.mockRejectedValue(
      Object.assign(new AxiosError('404'), { response: { status: 404 } })
    );
    openSubmitted('FAILED');
    renderWithProviders(<LevelTestPage />);

    expect(
      await screen.findByText(/접수한 답안의 결과를 이 기기에서 열 수 없어요/)
    ).toBeVisible();
    expect(document.body.textContent).not.toContain('보내지지 않으며');
  });

  test('T-LT-M4 접수 응답을 못 받으면 접수 실패로 단정하지 않는다', async () => {
    mocks.submitLevel.mockRejectedValue(offline());
    await submitThree();

    expect(
      await screen.findByText(/접수됐는지 확인하지 못했어요/)
    ).toBeVisible();
    expect(screen.queryByText(/답안을 접수하지 못했어요/)).toBeNull();
  });

  test('T-LT-M5 결과 응답을 못 받으면 인터넷 연결을 안내한다', async () => {
    mocks.levelResult.mockRejectedValue(offline());
    openSubmitted('FAILED');
    renderWithProviders(<LevelTestPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '인터넷 연결을 확인'
    );
  });

  test('T-LT-D1 풀이 사진 문구에 동의하고 접수하면 사진 동의를 서버에 알린다', async () => {
    renderWithProviders(<LevelTestPage />);
    fireEvent.click(
      await screen.findByRole('checkbox', {
        name: '답안과 풀이 사진의 AI 보조 분석에 동의해요. 거절해도 선생님이 확인해요.',
      })
    );
    await enterProfile();
    expect(await screen.findByText(problems[0].prompt)).toBeVisible();
    const radios = getSubmittedAnswerRadios();
    fireEvent.click(radios.first);
    fireEvent.click(radios.second);
    fireEvent.click(radios.third);
    await uploadAllAndOpenDeclaration();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    await waitFor(() =>
      expect(mocks.submitLevel).toHaveBeenCalledWith(7, true)
    );
  });

  test('T-LT-D1-OLD 예전 이어하기 정보로 접수하면 사진 동의를 보내지 않는다', async () => {
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({
        testId: 7,
        profile: {
          privacyConsent: true,
          aiConsent: true,
          schoolLevel: '고2',
          currentGrade: '3등급',
          goal: '2등급',
          worry: '계산 실수',
        },
        drafts: Object.fromEntries(
          [11, 12, 13].map((id) => [
            id,
            {
              selectedAnswer: '4',
              elapsedSeconds: 1,
              handwritingMediaId: 501,
            },
          ])
        ),
      })
    );
    renderWithProviders(<LevelTestPage />);

    fireEvent.click(
      await screen.findByRole('button', { name: '3/3 올림 · 다음' })
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );

    await waitFor(() => expect(mocks.submitLevel).toHaveBeenCalled());
    expect(mocks.submitLevel.mock.calls[0]).toEqual([7]);
  });
});
