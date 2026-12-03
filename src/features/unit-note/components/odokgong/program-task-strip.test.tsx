import type { UnitNoteNode } from '@/entities/unit-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProgramTaskStrip } from './program-task-strip';

const state = vi.hoisted(() => ({
  days: [] as unknown[],
  fail: false,
}));

vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    programDays: () =>
      state.fail
        ? Promise.reject(new Error('403'))
        : Promise.resolve(state.days),
  },
}));

const renderFresh = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
  );

const node = (openPins: number): UnitNoteNode =>
  ({
    nodeId: 5,
    displayName: '도함수',
    openPins,
    coverPage: { pageId: 77 },
  }) as UnitNoteNode;

describe('NL3 58일 프로그램 과제 띠', () => {
  it('T-PTASK-1 오늘 과제의 쓰기 링크와, 이미 낸 개념노트의 선생님 핀 링크를 한 띠에 보인다', async () => {
    state.fail = false;
    state.days = [
      {
        dayNo: 3,
        title: '도함수의 정의',
        date: '2026-12-02',
        done: false,
        submitted: false,
        conceptNodeId: 5,
      },
      {
        dayNo: 4,
        title: '개념노트 단원이 없는 날',
        date: '2026-12-03',
        done: false,
        submitted: false,
        conceptNodeId: null,
      },
      {
        dayNo: 2,
        title: '미분계수',
        date: '2026-12-01',
        done: false,
        submitted: true,
        conceptNodeId: 6,
      },
    ];
    renderFresh(
      <ProgramTaskStrip
        nodes={[node(0), { ...node(2), nodeId: 6 } as UnitNoteNode]}
        today="2026-12-02"
      />
    );
    const write = await screen.findByRole('link', {
      name: /도함수의 정의 · 개념노트/,
    });
    expect(write).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/5/write?pageId=77'
    );
    expect(write).toHaveTextContent('3일차 · 12/2 까지 · 아직');
    expect(write).toHaveTextContent('쓰기');
    const done = screen.getByRole('link', { name: /미분계수 · 개념노트/ });
    expect(done).toHaveAttribute('href', '/dashboard/student/unit-notes/6');
    expect(done).toHaveTextContent('2일차 · 냈어요 · 선생님 핀 2');
  });

  it('T-PTASK-2 거절: 58일 학생이 아니라 목록 호출이 실패하면 띠를 그리지 않는다', async () => {
    state.fail = true;
    const { container } = renderFresh(
      <ProgramTaskStrip
        nodes={[node(0)]}
        today="2026-12-02"
      />
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(
      container.querySelector('[data-testid="notes-program-strip"]')
    ).toBeNull();
  });
});
