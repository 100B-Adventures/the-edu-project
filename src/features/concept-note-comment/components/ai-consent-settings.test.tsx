import { conceptNoteCommentRepository } from '@/entities/concept-note-comment';
import { useMemberStore } from '@/store';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiConsentSettings } from './ai-consent-settings';

const renderAs = (role: 'ROLE_STUDENT' | 'ROLE_TEACHER', granted: boolean) => {
  useMemberStore
    .getState()
    .setMember({ id: 1, email: 'a@example.com', name: 'a', role });
  // 서버처럼 바꾼 값을 다음 조회에도 돌려준다.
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
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AiConsentSettings />
    </QueryClientProvider>
  );
  return { get, set };
};

describe('설정의 AI 코멘트 켜기·끄기', () => {
  afterEach(() => {
    useMemberStore.getState().clearMember();
    vi.restoreAllMocks();
  });

  it.each([
    ['T-AICON-SET-1 꺼진 상태에서 켠다', false, true],
    ['T-AICON-SET-2 켜진 상태에서 끈다', true, false],
  ])('%s', async (_name, before, after) => {
    const { set } = renderAs('ROLE_STUDENT', before);
    const toggle = screen.getByRole('switch', { name: 'AI 코멘트 받기' });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute('aria-checked', String(before));
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(toggle).toHaveAttribute('aria-checked', String(after))
    );
    expect(set.mock.calls[0]?.[0]).toBe(after);
  });

  it('T-AICON-SET-3 학생이 아니면 항목을 내지 않고 상태도 읽지 않는다', () => {
    const { get } = renderAs('ROLE_TEACHER', false);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});
