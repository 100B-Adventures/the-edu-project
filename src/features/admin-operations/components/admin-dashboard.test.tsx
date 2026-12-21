import { adminOperationsRepository } from '@/entities/admin-operations';
import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdminDashboard } from './admin-dashboard';
import { ADMIN_MENU, isAdminMenuActive } from './admin-menu';

const summary = {
  totalMemberCount: 120,
  newMemberCount: 3,
  consultationCount: 2,
  averageFirstResponseMinutes: null,
  activeStudyRoomCount: 7,
  challengeCount: 40,
  mostCommonConsultationCategory: null,
};

describe('관리자 첫 화면', () => {
  afterEach(() => vi.restoreAllMocks());

  it('T-ADM-HOME-1 이미 있는 API 의 숫자를 카드로 보이고 카드는 처리 화면으로 이어진다', async () => {
    const getSummary = vi
      .spyOn(adminOperationsRepository, 'getSummary')
      .mockResolvedValue(summary);
    vi.spyOn(
      adminOperationsRepository,
      'getPendingDeclarations'
    ).mockResolvedValue([]);
    vi.spyOn(
      adminOperationsRepository,
      'getConsultationReports'
    ).mockResolvedValue([]);
    vi.spyOn(adminOperationsRepository, 'getConsultations').mockResolvedValue({
      content: [],
      totalElements: 0,
      statusCounts: { RECEIVED: 4 },
      delayedCount: 0,
    });
    renderWithProviders(<AdminDashboard />);

    expect(
      await screen.findByTestId('admin-card-new-members-value')
    ).toHaveTextContent('3명');
    expect(getSummary).toHaveBeenCalledWith(1);
    expect(
      screen.getByTestId('admin-card-total-members-value')
    ).toHaveTextContent('120명');
    expect(
      screen.getByTestId('admin-card-waiting-consultations-value')
    ).toHaveTextContent('4건');
    expect(
      screen.getByTestId('admin-card-pending-declarations-value')
    ).toHaveTextContent('0건');
    expect(
      screen.getByTestId('admin-card-open-reports-value')
    ).toHaveTextContent('0건');
    expect(
      screen.getByTestId('admin-card-pending-declarations')
    ).toHaveAttribute('href', '/admin/declarations');
    // 관리자 API 가 없는 숫자(결제·활성 학생)는 카드로 만들지 않는다.
    expect(screen.queryByText(/결제/)).toBeNull();
  });

  it('T-ADM-HOME-2 숫자를 못 읽으면 0 으로 꾸미지 않고 불러오지 못함으로 보인다', async () => {
    vi.spyOn(adminOperationsRepository, 'getSummary').mockRejectedValue(
      new Error('x')
    );
    vi.spyOn(
      adminOperationsRepository,
      'getPendingDeclarations'
    ).mockResolvedValue([]);
    vi.spyOn(
      adminOperationsRepository,
      'getConsultationReports'
    ).mockResolvedValue([]);
    vi.spyOn(adminOperationsRepository, 'getConsultations').mockRejectedValue(
      new Error('x')
    );
    renderWithProviders(<AdminDashboard />);
    await waitFor(() =>
      expect(
        screen.getByTestId('admin-card-new-members-value')
      ).toHaveTextContent('불러오지 못함')
    );
  });

  it('T-ADM-HOME-3 바로가기에 기존 관리자 화면이 모두 있다', async () => {
    vi.spyOn(adminOperationsRepository, 'getSummary').mockResolvedValue(
      summary
    );
    vi.spyOn(
      adminOperationsRepository,
      'getPendingDeclarations'
    ).mockResolvedValue([]);
    vi.spyOn(
      adminOperationsRepository,
      'getConsultationReports'
    ).mockResolvedValue([]);
    vi.spyOn(adminOperationsRepository, 'getConsultations').mockResolvedValue({
      content: [],
      totalElements: 0,
      statusCounts: {},
      delayedCount: 0,
    });
    renderWithProviders(<AdminDashboard />);
    const links = await screen.findAllByTestId('admin-shortcut');
    const hrefs = links.map((a) => a.getAttribute('href'));
    for (const path of [
      '/admin/members',
      '/admin/study-rooms',
      '/admin/public-exams',
      '/admin/question-bank',
      '/admin/open-challenge',
      '/admin/column',
      '/admin/consultations',
      '/admin/declarations',
    ]) {
      expect(hrefs).toContain(path);
    }
    expect(within(links[0]).getByText(/./)).toBeTruthy();
  });

  it('T-ADM-HOME-4 홈 메뉴는 /admin 에서만 켜지고 하위 화면은 자기 메뉴가 켜진다', () => {
    expect(ADMIN_MENU[0].href).toBe('/admin');
    expect(isAdminMenuActive('/admin', '/admin')).toBe(true);
    expect(isAdminMenuActive('/admin/members', '/admin')).toBe(false);
    expect(isAdminMenuActive('/admin/members/3', '/admin/members')).toBe(true);
  });
});
