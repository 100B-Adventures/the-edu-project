import { conceptNoteCommentRepository } from '@/entities/concept-note-comment';
import type { Stroke } from '@/shared/components/drawing';
import { useMemberStore } from '@/store';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiSendNotice } from './ai-send-notice';
import { useSolutionHandwriting } from './use-solution-handwriting';

const upload = vi.fn(async () => ({ mediaId: 'drawing-1' }));

vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({ uploadDrawingAsync: upload, isUploading: false }),
}));

const STROKES = [{ id: 's1' }] as unknown as Stroke[];

const setup = (role: 'ROLE_STUDENT' | 'ROLE_TEACHER', granted: boolean) => {
  useMemberStore
    .getState()
    .setMember({ id: 1, email: 'a@example.com', name: 'a', role });
  let saved = granted;
  const get = vi
    .spyOn(conceptNoteCommentRepository, 'getAiConsent')
    .mockImplementation(async () => ({ granted: saved }));
  const set = vi
    .spyOn(conceptNoteCommentRepository, 'setAiConsent')
    .mockImplementation(async (value) => {
      saved = value;
      return { granted: saved };
    });
  const client = new QueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { get, set, wrapper };
};

afterEach(() => {
  vi.restoreAllMocks();
  upload.mockClear();
});

describe('AI 질문 창의 필기 전송 안내', () => {
  it('T-AISEND-1 동의가 꺼져 있으면 필기를 안 보낸다고 말하고, 한 번 눌러 켠다', async () => {
    const { set, wrapper } = setup('ROLE_STUDENT', false);
    render(<AiSendNotice hasDrawing />, { wrapper });

    expect(
      await screen.findByText('필기 없이 질문만 AI에 보내요.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        '켜면 개념노트의 필기와 붙인 사진, 문제 풀이의 필기를 AI에 보내요.'
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 켜기' }));

    expect(
      await screen.findByText('질문과 지금 풀이 필기를 AI에 보내요.')
    ).toBeInTheDocument();
    expect(set.mock.calls[0]?.[0]).toBe(true);
  });

  it('T-AISEND-2 선생님은 켤 수 없고 필기는 보내지 않는다', () => {
    const { get, wrapper } = setup('ROLE_TEACHER', false);
    render(<AiSendNotice hasDrawing />, { wrapper });

    expect(
      screen.getByText('필기 없이 질문만 AI에 보내요.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('T-AISEND-3 꺼져 있으면 필기를 올리지 않고, 켜면 새로고침 없이 다음 질문부터 올린다', async () => {
    const { wrapper } = setup('ROLE_STUDENT', false);
    const hook = renderHook(() => useSolutionHandwriting(STROKES), { wrapper });
    render(<AiSendNotice hasDrawing />, { wrapper });
    await screen.findByRole('button', { name: 'AI 코멘트 켜기' });

    await expect(
      hook.result.current.uploadSolutionMediaId()
    ).resolves.toBeUndefined();
    expect(upload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 켜기' }));
    await waitFor(async () =>
      expect(await hook.result.current.uploadSolutionMediaId()).toBe(
        'drawing-1'
      )
    );
  });
});
