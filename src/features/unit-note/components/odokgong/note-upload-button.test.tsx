import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NoteUploadButton } from './note-upload-button';

const mocks = vi.hoisted(() => ({
  uploadPageFile: vi.fn(),
  append: vi.fn(),
}));

vi.mock('@/entities/unit-note', () => ({
  repository: { uploadPageFile: mocks.uploadPageFile },
}));
vi.mock('../../hooks/use-unit-note-query', () => ({
  useAppendUnitNotePages: () => ({
    isPending: false,
    mutateAsync: mocks.append,
  }),
}));

const photo = () => new File(['x'], 'solve.png', { type: 'image/png' });

describe('시험 항목 QA1 내 노트 올리기 (시안 notes.html:153)', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('QA1-1 파일 입력이 화면에 있고 사진을 고르면 올려서 단원 끝쪽에 꽂는다', async () => {
    const user = userEvent.setup();
    mocks.uploadPageFile.mockResolvedValue({ mediaId: 'm-9' });
    mocks.append.mockResolvedValue({ nodes: [], detail: null });
    renderWithProviders(<NoteUploadButton nodeId={12} />);
    await user.upload(screen.getByTestId('note-upload-input'), photo());
    await waitFor(() =>
      expect(screen.getByText('책장에 꽂힘')).toBeInTheDocument()
    );
    expect(mocks.append).toHaveBeenCalledWith({
      pages: [{ source: 'UPLOAD', mediaId: 'm-9', cover: false }],
    });
  });

  it('QA1-2 거절: 올리기가 실패하면 쪽을 만들지 않고 다시 올리기를 보인다', async () => {
    const user = userEvent.setup();
    mocks.uploadPageFile.mockRejectedValue(new Error('업로드 실패'));
    renderWithProviders(<NoteUploadButton nodeId={12} />);
    await user.upload(screen.getByTestId('note-upload-input'), photo());
    expect(await screen.findByText('업로드 실패')).toBeInTheDocument();
    expect(mocks.append).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: '다시 올리기' })
    ).toBeInTheDocument();
  });
});
