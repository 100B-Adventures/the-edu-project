import { SessionProviderContext } from '@/providers/session/session-context';
import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { LevelTestPage } from './level-test-page';

const mocks = vi.hoisted(() => ({
  startLevel: vi.fn(),
  claimLevel: vi.fn(),
  levelProblems: vi.fn(),
  uploadLevelHandwriting: vi.fn(),
  answerLevel: vi.fn(),
  submitLevel: vi.fn(),
  levelResult: vi.fn(),
  publicCatalog: vi.fn(),
  programOrNull: vi.fn(),
}));

vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));
vi.mock('../hooks/use-sales-offers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-sales-offers')>()),
  useSalesOffers: () => ({
    data: { program: null, ebook: null },
    loading: false,
    error: false,
    reload: vi.fn(),
  }),
}));

const problems = [11, 12, 13].map((id) => ({
  problemSetId: id,
  problemRef: `LEVEL-${id}`,
  prompt: `문제 ${id}`,
  imageUrl: null,
  choices: ['1', '2'],
  point: 10,
  submittedAnswer: null,
  handwritingMediaId: null,
}));

const readyAndStart = async () => {
  for (const checkbox of (await screen.findAllByRole('checkbox')).slice(0, 3)) {
    fireEvent.click(checkbox);
  }
  fireEvent.click(
    screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
  );
};

const fillForm = () => {
  fireEvent.click(screen.getByRole('button', { name: '2등급' }));
  fireEvent.click(screen.getByRole('button', { name: '고2' }));
  fireEvent.click(screen.getByRole('button', { name: '실수가 많음' }));
  fireEvent.click(screen.getByLabelText(/개인정보 처리에 동의/));
  fireEvent.click(
    screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
  );
};

const toPhotoStep = async () => {
  await readyAndStart();
  fillForm();
  await screen.findByText('문제 11');
  const radios = screen.getAllByRole('radio');
  [0, 2, 4].forEach((index) => fireEvent.click(radios[index]!));
  screen.getAllByLabelText(/번 필기 PNG/).forEach((input, index) => {
    fireEvent.change(input, {
      target: {
        files: [new File(['p'], `s-${index}.png`, { type: 'image/png' })],
      },
    });
  });
  await waitFor(() => expect(screen.getAllByText('✓ 올림')).toHaveLength(3));
  fireEvent.click(screen.getByRole('button', { name: '3/3 올림 · 다음' }));
};

describe('레벨 테스트 흐름 보충(시안 3.1.9 level.html)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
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
    mocks.uploadLevelHandwriting.mockResolvedValue(501);
    mocks.answerLevel.mockResolvedValue(undefined);
    mocks.claimLevel.mockResolvedValue(undefined);
    mocks.programOrNull.mockResolvedValue(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('T-LT-A031 실전편 사진은 선택: 고르면 붙고 사진 빼기로 빠지며, 주 버튼은 AI 분석 결과 바로 받기 하나다', async () => {
    renderWithProviders(<LevelTestPage />);
    await toPhotoStep();
    expect(screen.getByText('3 / 3 · 선택 항목')).toBeVisible();
    expect(screen.getByText('실전편 사진 추가')).toBeVisible();
    fireEvent.change(screen.getByLabelText('실전편 사진 PNG'), {
      target: { files: [new File(['p'], 'book.png', { type: 'image/png' })] },
    });
    expect(await screen.findByText('실전편 사진을 더했어요')).toBeVisible();
    expect(mocks.uploadLevelHandwriting).toHaveBeenLastCalledWith(
      7,
      expect.any(File)
    );
    fireEvent.click(screen.getByRole('button', { name: '사진 빼기' }));
    expect(screen.getByText('실전편 사진 추가')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /건너뛰기|무료로 받기/ })
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    ).toBeEnabled();
  });

  const addPhoto = async () => {
    fireEvent.change(screen.getByLabelText('실전편 사진 PNG'), {
      target: { files: [new File(['p'], 'book.png', { type: 'image/png' })] },
    });
    expect(await screen.findByText('실전편 사진을 더했어요')).toBeVisible();
  };

  test('T-LT-M98 자기선언 쓰기 링크는 사진을 올린 뒤에만 보이고 /declarations/new?from=level 로 간다', async () => {
    renderWithProviders(<LevelTestPage />);
    await toPhotoStep();
    expect(screen.queryByRole('link', { name: '자기선언 쓰기' })).toBeNull();
    await addPhoto();
    expect(screen.getByRole('link', { name: '자기선언 쓰기' })).toHaveAttribute(
      'href',
      '/declarations/new?from=level'
    );
    fireEvent.click(screen.getByRole('button', { name: '사진 빼기' }));
    expect(screen.queryByRole('link', { name: '자기선언 쓰기' })).toBeNull();
  });

  test('T-LT-M98b 선언 쓰기에 다녀와 다시 그려도(재마운트) 사진 단계와 올린 사진이 남는다', async () => {
    const first = renderWithProviders(<LevelTestPage />);
    await toPhotoStep();
    await addPhoto();
    first.unmount();
    renderWithProviders(<LevelTestPage />);
    expect(await screen.findByText('실전편 사진을 더했어요')).toBeVisible();
    expect(screen.getByRole('link', { name: '자기선언 쓰기' })).toBeVisible();
    expect(screen.queryByText('문제 11')).toBeNull();
  });

  test('T-LT-M98c 제출이 실패한 뒤 다시 그려도 올린 사진이 남는다', async () => {
    mocks.submitLevel.mockRejectedValueOnce(new Error('network'));
    const first = renderWithProviders(<LevelTestPage />);
    await toPhotoStep();
    await addPhoto();
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    );
    await waitFor(() => expect(mocks.submitLevel).toHaveBeenCalled());
    first.unmount();
    renderWithProviders(<LevelTestPage />);
    expect(await screen.findByText('실전편 사진을 더했어요')).toBeVisible();
  });

  test('T-LT-A034 인터넷이 끊기면 안내가 뜨고 제출이 잠기며 답은 이 기기에 남는다', async () => {
    renderWithProviders(<LevelTestPage />);
    await toPhotoStep();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    expect(await screen.findByTestId('level-offline')).toHaveTextContent(
      '답은 이 기기에 먼저 저장'
    );
    expect(
      screen.getByRole('button', { name: 'AI 분석 결과 바로 받기' })
    ).toBeDisabled();
    expect(window.localStorage.getItem('odokgong.level.resume-v1')).toContain(
      '"selectedAnswer":"1"'
    );
  });

  test('T-LT-A215 학교에 다니지 않아요를 고르면 목표·범위·최근 성적 칸이 나오고 목표를 안 고르면 다음이 닫힌다', async () => {
    renderWithProviders(<LevelTestPage />);
    await readyAndStart();
    fireEvent.click(
      screen.getByRole('button', {
        name: '학교에 다니지 않아요(검정고시·N수 등)',
      })
    );
    expect(
      screen.getByText('목표를 고르면 다음으로 갈 수 있어요')
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '공통수학 (고1 범위)' })
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '검정고시 점수' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '실수가 많음' }));
    expect(
      screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '수능' }));
    // 목표를 골라도 개인정보 동의를 안 하면 다음은 잠겨 있다(시안에 없는 칸, 미성년 학생 정보).
    expect(
      screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
    ).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/개인정보 처리에 동의/));
    expect(
      screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
    ).toBeEnabled();
    expect(
      screen.queryByText('목표를 고르면 다음으로 갈 수 있어요')
    ).toBeNull();
  });

  test('T-LT-A214 58일 회원이 열면 진행 중 안내와 다시 받기가 먼저 보이고, 누르면 정보 입력으로 간다', async () => {
    // 같은 토큰에는 서버가 지난 테스트를 돌려주므로 다시 받기는 토큰을 새로 받는다.
    window.localStorage.setItem('odokgong.level.guest-token', 'old-token');
    mocks.programOrNull.mockResolvedValue({
      enrollmentId: 1,
      courseTitle: '58일 프로그램',
      status: 'ACTIVE',
      currentDay: 22,
      totalDays: 58,
      bufferCoupons: 0,
      coupons: [],
    });
    renderWithProviders(
      <SessionProviderContext.Provider
        value={{ status: 'authenticated', member: null } as never}
      >
        <LevelTestPage />
      </SessionProviderContext.Provider>
    );
    expect(
      await screen.findByText('58일 프로그램 22일차 진행 중이에요')
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /레벨 테스트 시작/ })
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '다시 받기' }));
    expect(
      window.localStorage.getItem('odokgong.level.guest-token')
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: '다음 · 맞춤 문제 받기' })
    ).toBeVisible();
  });
});
