import type { ReactElement } from 'react';

import {
  backendExtras,
  parseAttachments,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as baseRender, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LessonLinks, linkErrorText } from './lesson-links';

const render = (ui: ReactElement) =>
  baseRender(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        {children}
      </QueryClientProvider>
    ),
  });

describe('수업노트 영상 링크(R15-05, 3.1.9 t-lesson.html)', () => {
  it('T-ELM-R1505 선생님은 "영상 링크"를 눌러 주소를 입력해 붙인다', async () => {
    vi.spyOn(backendExtras, 'noteAttachments').mockResolvedValue({
      boards: [],
      links: [],
      lessonBoards: [],
    });
    const add = vi.spyOn(backendExtras, 'addNoteLink').mockResolvedValue('OK');
    render(
      <LessonLinks
        noteId={4}
        editable
      />
    );
    await userEvent.click(screen.getByRole('button', { name: '영상 링크' }));
    await userEvent.type(
      screen.getByLabelText('영상 주소'),
      'https://youtu.be/abc'
    );
    await userEvent.click(screen.getByRole('button', { name: '링크 붙이기' }));
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(4, {
        url: 'https://youtu.be/abc',
        title: undefined,
      })
    );
  });
  it('T-ELM-R1505 거절: 학생에게는 입력이 없고 링크가 없으면 칸도 없다, 잘못된 주소는 이유가 나온다', async () => {
    vi.spyOn(backendExtras, 'noteAttachments').mockResolvedValue({
      boards: [],
      links: [],
      lessonBoards: [],
    });
    const { container } = render(
      <LessonLinks
        noteId={4}
        editable={false}
      />
    );
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(linkErrorText('INVALID')).toContain('영상 주소를 확인');
    expect(linkErrorText('OK')).toBeNull();
  });
});

describe('수업 판서 목록', () => {
  it('서버가 준 lessonBoards 를 순서대로 읽고, 글자가 아닌 값은 버린다', () => {
    expect(
      parseAttachments({ lessonBoards: ['https://x/1', '', 3, 'https://x/2'] })
        .lessonBoards
    ).toEqual(['https://x/1', 'https://x/2']);
    expect(parseAttachments({}).lessonBoards).toEqual([]);
  });
});
