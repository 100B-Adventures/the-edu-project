import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import StudentDashboardLayout from './layout';

const role = vi.hoisted(() => ({ value: 'ROLE_TEACHER' }));
vi.mock('@/shared/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib')>()),
  fetchMemberRole: async () => ({
    status: 'authenticated',
    role: role.value,
    name: '이름',
  }),
}));
vi.mock('@/shared/lib/assert-dashboard-role', () => ({
  assertDashboardRole: vi.fn(),
}));

describe('학생 화면 문지기(M83)', () => {
  it('T-GATE-M83 선생님은 넘기지 않고 막힘 화면과 학생 현황 단추를 본다', async () => {
    render(await StudentDashboardLayout({ children: <p>학생 화면 본문</p> }));
    expect(screen.getByRole('link', { name: '학생 현황으로' })).toHaveAttribute(
      'href',
      '/dashboard/teacher'
    );
    expect(screen.queryByText('학생 화면 본문')).toBeNull();
  });

  it('T-GATE-M83 학생은 본문을 본다', async () => {
    role.value = 'ROLE_STUDENT';
    render(await StudentDashboardLayout({ children: <p>학생 화면 본문</p> }));
    expect(screen.getByText('학생 화면 본문')).toBeInTheDocument();
  });
});
