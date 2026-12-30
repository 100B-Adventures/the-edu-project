import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BlankResultDialog, announceBlankResult } from './blank-result';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/ui')>()),
  showBottomToast: toast,
}));

const RESULT = {
  reviewNo: 1,
  reviewCount: 1,
  graduated: false,
  schedulerVersion: 1,
  countedAsReview: true,
  nextReviewAt: '2027-01-02T09:00:00',
  reward: { granted: true, exp: 20 },
};

describe('3.1.11 백지 등록 결과(시안 solve.html .stamp)', () => {
  it('T-BLANK-STAMP-3111 화면을 바꾸지 않고 가운데 창과 알림으로 보인다', () => {
    announceBlankResult(RESULT);
    render(<BlankResultDialog result={RESULT} />);
    expect(screen.getByRole('dialog')).toHaveClass('max-w-90!');
    expect(toast).toHaveBeenCalledWith(
      '+20 EXP · 백지에 다시 풀었어요 · 이 문제 1회독'
    );
  });
});
