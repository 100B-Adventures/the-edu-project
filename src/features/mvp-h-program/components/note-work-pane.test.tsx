import type { Stroke } from '@/shared/components/drawing';
import { loadPageStrokes } from '@/shared/components/drawing/model/drawing-storage';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { markSentStrokes } from '../lib/sent-strokes';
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

describe('58일 일차 노트 칸 아래 줄 (1024 에서 분할을 끌면 저장 표시가 단추 밑에 깔림)', () => {
  it('T-P58FT-1 저장 표시는 글 폭 아래로 줄지 않는다(좁으면 제출 단추가 아랫줄로 간다)', () => {
    renderPane();
    const first = screen.getByText('자동 저장 ·');
    const status = first.closest('[aria-live]')!;
    // min-w-0 이 있으면 flex 줄바꿈이 이 칸 폭을 0 으로 세어, 남는 폭이 글보다 좁아도 단추를 내리지 않는다.
    expect(status.className).not.toContain('min-w-0');
    // 'shell:@max-md:basis-0' 같은 예전 클래스는 통과하지 않게 낱말로 비교한다.
    expect(status.classList.contains('@max-md:basis-0')).toBe(true);
    // nowrap 덩어리가 아니면 좁은 칸에서 글자 단위로 갈려 4~12줄로 찌그러진다.
    expect(first.className).toContain('whitespace-nowrap');
    expect(first.parentElement!.lastElementChild!.className).toContain(
      'whitespace-nowrap'
    );
    expect(status.querySelector('i')!.className).toContain('shrink-0');
    // 저장 상태 점은 시안 --ok(31,138,91). 시스템 성공색(52,199,89)이 아니다.
    expect(status.querySelector('i')).toHaveClass('p58-saved-dot');
  });
});

describe('낸 날에 이 기기에 남은 필기 보기', () => {
  const props = {
    dayNo: 22,
    label: '22일차',
    onStrokesChange: vi.fn(),
    onSubmit: vi.fn(),
    submitting: false,
    submitted: true,
    ready: true,
    tags: [],
    onTagClick: vi.fn(),
    onCamera: vi.fn(),
    submittedImageUrl: 'https://files.test/note.png',
  };
  const draft = [
    {
      id: 's1',
      tool: 'pen',
      color: '#1d2a52',
      size: 3,
      points: [{ x: 0.1, y: 0.1, pressure: 0.5 }],
    },
  ] as Stroke[];

  it('T-P58LD-1 낸 것과 다른 획 초안이 있으면 새로 연 화면에도 단추가 있고, 읽기 전용으로 덮는다', async () => {
    window.localStorage.clear();
    vi.mocked(loadPageStrokes).mockResolvedValueOnce(draft);
    render(<NoteWorkPane {...props} />);
    fireEvent.click(
      await screen.findByRole('button', { name: '이 기기에 쓴 필기 보기' })
    );
    expect(screen.queryByTestId('p58-submitted-note')).toBeNull();
    const blocker = screen.getByTestId('p58-local-draft');
    expect(screen.getByTestId('solution-drawing-surface')).toContainElement(
      blocker
    );
    for (const name of ['absolute', 'inset-0', 'z-20'])
      expect(blocker.classList.contains(name)).toBe(true);
    expect(blocker.classList.contains('pointer-events-none')).toBe(false);
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '제출 그림 보기' }));
    expect(screen.getByTestId('p58-submitted-note')).toBeVisible();
    expect(screen.queryByTestId('p58-local-draft')).toBeNull();
  });

  it('T-P58LD-2 이 기기의 획이 낸 것과 같으면 단추가 없다', async () => {
    window.localStorage.clear();
    markSentStrokes('p58-day:7:22', draft);
    vi.mocked(loadPageStrokes).mockResolvedValueOnce(draft);
    const onStrokesChange = vi.fn();
    render(
      <NoteWorkPane
        {...props}
        onStrokesChange={onStrokesChange}
      />
    );
    await waitFor(() =>
      expect(onStrokesChange).toHaveBeenLastCalledWith([
        expect.objectContaining({ id: 's1' }),
      ])
    );
    expect(
      screen.queryByRole('button', { name: '이 기기에 쓴 필기 보기' })
    ).toBeNull();
  });
});

describe('390 아래 줄은 시안처럼 한 줄 (시안 p58-day.html:55-58·90·145)', () => {
  it('T-P58FT-2 좁은 칸(폰, 1024 노트 칸)에서는 두 단추가 글을 두 줄로 접고 저장 표시와 한 줄에 선다', () => {
    renderPane();
    for (const button of [
      screen.getByRole('link', { name: '예전 노트 보기' }),
      screen.getByRole('button', { name: '개념노트 제출' }),
    ]) {
      expect(button.className).toContain('@max-md:basis-24');
      expect(button.className).toContain('@max-md:whitespace-normal');
      expect(button.className).toContain('h-11.5!');
    }
  });

  it('T-P58FT-3 저장 표시 글은 시안 값(13.5px·700·rgb(107,114,128))이다', () => {
    renderPane();
    const status = screen.getByText('자동 저장 ·').closest('[aria-live]')!;
    expect(status.className).toContain('text-odok-meta');
    expect(status.className).toContain('font-bold');
    expect(status.className).toContain('text-gray-9');
  });
});

describe('낸 날에 이 기기에 남은 사진', () => {
  it('T-P58LD-3 보고 지울 수 있다', () => {
    URL.createObjectURL = vi.fn(() => 'blob:left');
    URL.revokeObjectURL = vi.fn();
    const onClearPhotos = vi.fn();
    const photo = new File(['x'], 'left.jpg', { type: 'image/jpeg' });
    render(
      <NoteWorkPane
        dayNo={22}
        label="22일차"
        onStrokesChange={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
        submitted
        ready
        tags={[]}
        onTagClick={vi.fn()}
        onCamera={vi.fn()}
        submittedImageUrl="https://files.test/note.png"
        photoCount={1}
        localPhotos={[photo]}
        onClearPhotos={onClearPhotos}
      />
    );
    expect(screen.queryByTestId('p58-note-photo-count')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: '이 기기에 쓴 필기 보기' })
    );
    expect(
      screen.getByRole('img', { name: '이 기기에 남은 사진 1' })
    ).toHaveAttribute('src', 'blob:left');
    fireEvent.click(screen.getByRole('button', { name: '사진 지우기' }));
    expect(onClearPhotos).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(onClearPhotos).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '사진 지우기' }));
    fireEvent.click(screen.getByRole('button', { name: '지우기' }));
    expect(onClearPhotos).toHaveBeenCalledTimes(1);
  });
});
