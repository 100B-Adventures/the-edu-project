import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { BestNotesPage } from './community-pages';

const mocks = vi.hoisted(() => ({
  bestCandidates: vi.fn(),
  pickBest: vi.fn(),
  deleteBest: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));

const CANDIDATE = {
  publicNoteId: 1,
  studentName: '김민서',
  title: '순간변화율 = 미분계수',
  preview: '순간변화율은 미분계수와 같다.',
  selected: false,
  noteKind: 'CONCEPT',
  redactedImageUrl: null,
  fixCount: 3,
  commentCount: 7,
  pinCount: 4,
  sourceType: 'UNIT_NOTE_PAGE',
  sourceId: 11,
  sourceVersionNo: 4,
};

describe('이번 주 베스트 권한 없음(시안 E-TBS-2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bestCandidates.mockResolvedValue([CANDIDATE]);
  });

  const pick = async () => {
    renderWithProviders(<BestNotesPage />);
    // 미리보기 칸은 후보 조회가 끝나기 전에도 빈 상태로 먼저 그려진다. 첫 후보가 골라져 선정 이유 칸이 생길 때까지 기다린다.
    const reasonInput = await screen.findByLabelText(/선정 이유/);
    const preview = screen.getByTestId('best-preview');
    fireEvent.change(reasonInput, {
      target: { value: '고친 흔적이 분명해요' },
    });
    fireEvent.click(
      within(preview).getByRole('button', { name: '베스트로 정하기' })
    );
  };

  test('T-EDG-TBS-2 방을 같이 쓰지 않는 학생의 노트를 고르면 403 안내 한 줄이 뜬다', async () => {
    mocks.pickBest.mockRejectedValue({ response: { status: 403 } });
    await pick();
    expect(await screen.findByTestId('best-pick-message')).toHaveTextContent(
      '같은 방 학생의 노트만 고를 수 있어요'
    );
    expect(mocks.bestCandidates).toHaveBeenCalledTimes(1);
  });

  test('T-EDG-TBS-2b 403 이 아닌 실패는 다른 문구로 다시 누르라고 한다', async () => {
    mocks.pickBest.mockRejectedValue({ response: { status: 500 } });
    await pick();
    expect(await screen.findByTestId('best-pick-message')).toHaveTextContent(
      '베스트로 고르지 못했어요'
    );
  });

  test('T-EDG-TBS-2c 목록 조회가 403 이면 같은 방 학생의 노트만 볼 수 있다고 알린다', async () => {
    mocks.bestCandidates.mockRejectedValue({ response: { status: 403 } });
    renderWithProviders(<BestNotesPage />);
    expect(
      await screen.findByText('같은 방 학생의 노트만 볼 수 있어요')
    ).toBeInTheDocument();
  });
});
