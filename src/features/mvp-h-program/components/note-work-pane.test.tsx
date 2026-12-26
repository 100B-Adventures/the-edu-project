import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteWorkPane } from './note-work-pane';

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: { id: 7 } }),
}));
vi.mock('@/shared/components/drawing/model/drawing-storage', () => ({
  loadPageStrokes: vi.fn().mockResolvedValue([]),
  savePageStrokes: vi.fn().mockResolvedValue(undefined),
}));

const renderPane = () =>
  render(
    <NoteWorkPane
      dayNo={16}
      label="16일차"
      onStrokesChange={vi.fn()}
      onSubmit={vi.fn()}
      submitting={false}
      submitted={false}
      ready
      tags={[]}
      onTagClick={vi.fn()}
      onCamera={vi.fn()}
    />
  );

describe('58일 일차 노트 칸 도구 막대 (QA F · 1024 에서 도구가 칸 밖으로 잘림)', () => {
  it('T-P58TB-1 도구 단추(펜·지우개·되돌리기·색 3·카메라)가 모두 있고 줄어들지 않는다', () => {
    renderPane();
    const bar = screen.getByRole('toolbar', { name: '필기 도구' });
    const names = [
      '펜',
      '지우개',
      '되돌리기',
      '남색 펜',
      '주황 펜',
      '파랑 펜',
      '종이 노트 찍기',
    ];
    for (const name of names) {
      const button = within(bar).getByRole('button', { name });
      expect(button.className).toContain('shrink-0');
      // 1024 이상은 시안처럼 칸이 좁으면 함께 줄어든다(시안 34px, R21).
      expect(button.className).toContain('shell:shrink');
    }
  });

  it('T-P58TB-2 제목은 줄바꿈을 허용해 좁은 칸에서 줄어든다(도구가 밀려 잘리지 않게)', () => {
    renderPane();
    const bar = screen.getByRole('toolbar', { name: '필기 도구' });
    const title = within(bar)
      .getByText(/내 개념노트/)
      .closest('p');
    expect(title).not.toBeNull();
    expect(title!.className).not.toContain('whitespace-nowrap');
    expect(title!.className).toContain('min-w-0');
    // 분할 60% 의 좁은 칸(1024): 제목을 숨기고 도구를 줄바꿈해 잘리지 않게 한다(실측은 헤드리스 1024·60%).
    expect(title!.className).toContain('@max-sm:hidden');
    expect(bar.className).toContain('flex-wrap');
  });
});
