import { toast } from 'react-toastify';

import { conceptNoteCommentRepository } from '@/entities/concept-note-comment';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';
import { PinHead } from './pin-head';

// 서버·기기 저장만 가짜로 두고 저장 훅과 AI 핀 칩은 실제 것을 쓴다.
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: vi.fn(),
    saveVersion: vi.fn(),
    pins: vi.fn(),
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: async () => null,
  saveNoteDraft: async () => {},
  clearNoteDraft: async () => {},
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));

const version = (id: number) => ({
  id,
  versionNo: id,
  handwriting: JSON.stringify({ text: '', strokes: [] }),
});

const Harness = () => {
  const ink = useNoteInk(12, 91, 'PEN', true, false);
  return (
    <>
      <button
        type="button"
        disabled={ink.locked}
        onClick={ink.save}
      >
        저장
      </button>
      <PinHead
        pageId={91}
        nodeId={12}
        scope="student"
        onToggle={() => {}}
      />
    </>
  );
};

describe('노트 저장 한 번의 두 알림', () => {
  it('T-NINK-SAVE-9 저장하면 EXP 알림이 뜨고 머리 칩은 AI 읽는 중이 된다', async () => {
    vi.mocked(collaborationApi.versions).mockResolvedValue([
      version(1),
    ] as never);
    vi.mocked(collaborationApi.pins).mockResolvedValue([]);
    vi.mocked(collaborationApi.saveVersion).mockImplementation(async () => {
      vi.mocked(collaborationApi.versions).mockResolvedValue([
        version(1),
        version(2),
      ] as never);
      return { id: 2, versionNo: 2, reward: { exp: 10 } } as never;
    });
    vi.spyOn(conceptNoteCommentRepository, 'getAiConsent').mockResolvedValue({
      granted: true,
    });
    vi.spyOn(conceptNoteCommentRepository, 'get').mockResolvedValue({
      status: 'NOT_GENERATED',
      budgetPool: 'PROGRAM',
      period: 'KST_DAY',
      remaining: 2,
      limit: 3,
      retryAllowed: true,
    } as never);
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <Harness />
      </QueryClientProvider>
    );
    expect(await screen.findByText('AI 코멘트 요청')).toBeInTheDocument();
    const save = screen.getByRole('button', { name: '저장' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    expect(await screen.findByText('AI 읽는 중')).toBeInTheDocument();
    expect(showBottomToast).toHaveBeenCalledWith(
      '+10 EXP · 노트를 저장했어요',
      { aboveTools: true }
    );
  });

  const failed = (status?: number, message?: string) => {
    const error = new AxiosError('failed');
    if (status) error.response = { status, data: { message } } as never;
    return error;
  };
  const fallback = '저장하지 못했어요. 다시 눌러 주세요.';

  it.each([
    ['4xx 이유 있음', failed(400, '선생님 쪽이에요.'), '선생님 쪽이에요.'],
    ['4xx 이유 없음', failed(409), fallback],
    ['500', failed(500, 'x'), fallback],
    ['연결 끊김', failed(), fallback],
  ])(
    '거절: %s 이면 안내는 하나고 다시 누를 수 있다',
    async (_, error, text) => {
      vi.mocked(collaborationApi.versions).mockResolvedValue([
        version(1),
      ] as never);
      vi.mocked(collaborationApi.pins).mockResolvedValue([]);
      vi.mocked(collaborationApi.saveVersion).mockRejectedValue(error);
      vi.mocked(showBottomToast).mockClear();
      const notice = vi.spyOn(toast, 'error').mockClear();
      render(
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <Harness />
        </QueryClientProvider>
      );
      const save = screen.getByRole('button', { name: '저장' });
      await waitFor(() => expect(save).toBeEnabled());
      fireEvent.click(save);
      await waitFor(() => expect(notice).toHaveBeenCalledTimes(1));
      expect(notice).toHaveBeenCalledWith(text);
      expect(showBottomToast).not.toHaveBeenCalled();
      await waitFor(() => expect(save).toBeEnabled());
    }
  );
});
