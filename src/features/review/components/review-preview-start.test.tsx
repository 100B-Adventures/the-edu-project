import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PreviewCard } from '../quest-preview';
import { ReviewPreviewDialog } from './review-preview-dialog';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  startNew: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/entities/wrong-answer', () => ({
  reviewRepository: { startNew: mocks.startNew },
}));
vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/ui')>()),
  showBottomToast: mocks.toast,
}));

const newCard = (): PreviewCard => ({
  wrongAnswerId: null,
  challengeId: 4052,
  title: '새 문제',
  unitName: null,
  thumbUrl: null,
  reasons: [],
  reasonText: null,
  dueBadge: { kind: 'QUEST', label: '' },
  reviewCount: 0,
  maxReviews: 0,
  lastReviewedAt: null,
  origin: null,
});

describe('T-G5-START-FE 미리보기 시트 풀기 시작(PRD AC-62b)', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('T-G5-START-FE-2 새 문제는 "풀기 시작"을 누르면 등록 API 를 부르고 돌아온 줄 번호로 풀이를 연다', async () => {
    const user = userEvent.setup();
    mocks.startNew.mockResolvedValue({ wrongAnswerId: 77, created: true });
    renderWithProviders(
      <ReviewPreviewDialog
        card={newCard()}
        onClose={() => {}}
      />
    );
    await user.click(screen.getByRole('button', { name: '풀기 시작' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.startNew).toHaveBeenCalledWith(4052);
    expect(mocks.push.mock.calls[0]![0]).toContain('77');
  });

  it('T-G5-START-FE-3 거절: 등록에 실패하면 풀이로 가지 않고 다시 누르라고 알린다', async () => {
    const user = userEvent.setup();
    mocks.startNew.mockRejectedValue(new Error('boom'));
    renderWithProviders(
      <ReviewPreviewDialog
        card={newCard()}
        onClose={() => {}}
      />
    );
    await user.click(screen.getByRole('button', { name: '풀기 시작' }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
    expect(mocks.push).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '풀기 시작' })).toBeEnabled();
  });

  it('T-G5-START-FE-4 이미 N회독에 있는 문제는 등록 API 없이 바로 그 줄로 풀이를 연다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ReviewPreviewDialog
        card={{ ...newCard(), wrongAnswerId: 9 }}
        onClose={() => {}}
      />
    );
    await user.click(screen.getByRole('button', { name: '해설 없이 다시 풀기' }));
    expect(mocks.startNew).not.toHaveBeenCalled();
    expect(mocks.push.mock.calls[0]![0]).toContain('9');
  });
});
