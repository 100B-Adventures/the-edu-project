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
  it('T-PTASK-1 오늘 과제의 단원 개념노트 쓰기 링크와 선생님 핀 링크를 보인다', async () => {
    state.fail = false;
    state.days = [
      {
        dayNo: 3,
        title: '도함수의 정의',
        date: '2026-12-02',
        done: false,
        conceptNodeId: 5,
      },
    ];
    renderFresh(
      <ProgramTaskStrip
        nodes={[node(2)]}
        today="2026-12-02"
      />
    );
    expect(
      await screen.findByRole('link', { name: /도함수의 정의 · 개념노트 쓰기/ })
    ).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/5/write?pageId=77'
    );
    expect(screen.getByRole('link', { name: /선생님 핀 2/ })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/5'
    );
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
