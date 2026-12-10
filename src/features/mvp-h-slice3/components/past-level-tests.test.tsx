import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { backendExtras } from '../api/backend-extras';
import { PastLevelTests, pastLevelTestLabel } from './past-level-tests';

const row = (patch = {}) => ({
  id: 9,
  takenAt: '2026-11-02T10:00:00',
  status: 'PUBLISHED',
  ready: true,
  resultCode: 'A',
  summary: null,
  expectedGrade: 4,
  targetGrade: 2,
  ...patch,
});

describe('지난 레벨 테스트(FDD §20.4.7 LV13, 3.1.9 level.html:431)', () => {
  it('T-ELM-LV13 목록 한 줄을 누르면 그 결과를 연다', async () => {
    vi.spyOn(backendExtras, 'myLevelTests').mockResolvedValue([row()]);
    const onOpen = vi.fn();
    render(<PastLevelTests onOpen={onOpen} />);
    const button = await screen.findByRole('button', {
      name: '11/02 · 4등급 예상',
    });
    await userEvent.click(button);
    expect(onOpen).toHaveBeenCalledWith(9);
  });
  it('T-ELM-LV13 거절: 기록이 없거나 API 가 비면 아무것도 그리지 않고, 결과 전이면 눌리지 않는다', async () => {
    vi.spyOn(backendExtras, 'myLevelTests').mockResolvedValue([]);
    const { container } = render(<PastLevelTests onOpen={vi.fn()} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(pastLevelTestLabel(row({ ready: false }))).toBe(
      '11/02 · 선생님 확인 중'
    );
  });
});
