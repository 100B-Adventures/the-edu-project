import { conceptNoteCommentRepository } from '@/entities/concept-note-comment';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { closeAiPin } from '@/features/unit-note/lib/ai-pin-store';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PinnedPage } from './note-viewer';

// AI 핀 쪽은 실제 부품을 쓰고, 필기 층만 캔버스 하나로 바꾼다.
vi.mock('./note-ink', () => ({
  NoteInkLayer: () => <canvas data-drawing-surface="" />,
  useNoteInk: () => undefined,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));

// jsdom 에는 PointerEvent 가 없어 MouseEvent 에 포인터 값을 얹은 대역을 쓴다.
class FakePointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? 'mouse';
  }
}
vi.stubGlobal('PointerEvent', FakePointerEvent);

const show = () => {
  vi.spyOn(collaborationApi, 'versions').mockResolvedValue([
    { id: 70 },
  ] as never);
  vi.spyOn(collaborationApi, 'pins').mockResolvedValue([
    {
      id: 1,
      x: 0.5,
      y: 0.5,
      authorKind: 'TEACHER',
      authorName: '선생',
      status: 'OPEN',
      body: '선생님 말',
    },
  ] as never);
  vi.spyOn(conceptNoteCommentRepository, 'get').mockResolvedValue({
    status: 'READY',
    summary: '요약이에요',
    strengths: [],
    improvements: [],
    references: [],
  } as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PinnedPage
        page={{ pageId: 7, position: 1, viewUrl: null }}
        scope="student"
        ink={{ hideImage: false } as never}
      />
    </QueryClientProvider>
  );
};

describe('노트 쪽에 AI 핀 연결', () => {
  afterEach(() => {
    closeAiPin();
    vi.restoreAllMocks();
  });

  it('T-NOTE-AIPIN-10 학생 노트 쪽에 AI 핀이 서고, 핀 위에서 시작한 펜 획은 필기 칸이 받는다', async () => {
    show();
    const pin = await screen.findByRole('button', { name: 'AI 핀' });
    const canvas = document.querySelector('canvas')!;
    const downs: Event[] = [];
    canvas.addEventListener('pointerdown', (event) => downs.push(event));
    const at = { pointerId: 1, pointerType: 'pen', button: 0 };
    fireEvent.pointerDown(pin, { ...at, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(pin, { ...at, clientX: 40, clientY: 40 });
    expect(downs).toHaveLength(1);
    fireEvent.click(pin);
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
  });

  it('T-NOTE-AIPIN-11 선생님 핀을 누르면 열린 AI 말풍선이 닫힌다', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'AI 핀' }));
    expect(screen.getByTestId('note-ai-bubble')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /^핀 1/ }));
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
  });

  it('T-NOTE-AIPIN-16 AI 핀을 열면 열려 있던 선생님 말풍선이 닫혀 겹치지 않는다', async () => {
    show();
    const teacher = await screen.findByRole('button', { name: /^핀 1/ });
    fireEvent.click(teacher);
    expect(screen.getByText('선생님 말')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'AI 핀' }));
    expect(screen.getByTestId('note-ai-bubble')).toBeInTheDocument();
    expect(screen.queryByText('선생님 말')).toBeNull();
  });
});
