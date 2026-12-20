import { adminOperationsRepository } from '@/entities/admin-operations';
import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdminDeclarations } from './admin-declarations';

const rows = [
  {
    id: 7,
    memberId: 3,
    kind: 'PLEDGE',
    redactedPreview: '매일 한 문제씩 풀겠다',
    showWeeklyLog: false,
    createdAt: '2026-12-20T09:30:00',
  },
];

describe('관리자 자기선언 승인(AC-87e)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('T-ADM-DCL-1 대기 글의 가린 본문·종류·작성 시각이 그려지고 사진 칸은 없다', async () => {
    vi.spyOn(
      adminOperationsRepository,
      'getPendingDeclarations'
    ).mockResolvedValue(rows);
    renderWithProviders(<AdminDeclarations />);
    expect(await screen.findByText('매일 한 문제씩 풀겠다')).toBeVisible();
    expect(screen.getByText('약속')).toBeVisible();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('T-ADM-DCL-2 승인을 누르면 approve 주소를 부르고 목록을 다시 읽는다', async () => {
    const list = vi
      .spyOn(adminOperationsRepository, 'getPendingDeclarations')
      .mockResolvedValueOnce(rows)
      .mockResolvedValue([]);
    const approve = vi
      .spyOn(adminOperationsRepository, 'approveDeclaration')
      .mockResolvedValue();
    renderWithProviders(<AdminDeclarations />);
    fireEvent.click(await screen.findByTestId('admin-declaration-approve'));
    await waitFor(() => expect(approve).toHaveBeenCalledWith(7));
    expect(await screen.findByTestId('admin-declarations-empty')).toBeVisible();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('T-ADM-DCL-3 반려를 누르면 reject 주소를 부른다', async () => {
    vi.spyOn(
      adminOperationsRepository,
      'getPendingDeclarations'
    ).mockResolvedValue(rows);
    const reject = vi
      .spyOn(adminOperationsRepository, 'rejectDeclaration')
      .mockResolvedValue();
    renderWithProviders(<AdminDeclarations />);
    fireEvent.click(await screen.findByTestId('admin-declaration-reject'));
    await waitFor(() => expect(reject).toHaveBeenCalledWith(7));
  });

  it('T-ADM-DCL-4 거절: 처리가 실패하면 실패 문구가 보이고 글은 목록에 남는다', async () => {
    vi.spyOn(
      adminOperationsRepository,
      'getPendingDeclarations'
    ).mockResolvedValue(rows);
    vi.spyOn(adminOperationsRepository, 'approveDeclaration').mockRejectedValue(
      new Error('409')
    );
    renderWithProviders(<AdminDeclarations />);
    fireEvent.click(await screen.findByTestId('admin-declaration-approve'));
    expect(await screen.findByTestId('admin-declarations-error')).toBeVisible();
    expect(screen.getByText('매일 한 문제씩 풀겠다')).toBeVisible();
  });
});
