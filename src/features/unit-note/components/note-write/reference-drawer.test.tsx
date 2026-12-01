import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReferenceDrawer } from './reference-drawer';

const mocks = vi.hoisted(() => ({
  uploadImportPhoto: vi.fn(),
  add: vi.fn(),
}));

vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadImportPhoto: mocks.uploadImportPhoto },
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNoteReferences: () => ({
    query: { data: [] },
    add: { isPending: false, mutate: vi.fn(), mutateAsync: mocks.add },
    remove: { mutate: vi.fn() },
  }),
}));

describe('시험 항목 QA1 참고자료 내 사진 올리기 (시안 solve.html:659·829, 대조표 #71)', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('QA1-8 사진을 고르면 올려서 MEDIA 참고자료로 붙인다', async () => {
    const user = userEvent.setup();
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 9, sha256: 'x' });
    mocks.add.mockResolvedValue({});
    renderWithProviders(<ReferenceDrawer pageId={5} />);
    await user.upload(
      screen.getByTestId('reference-photo-input'),
      new File(['x'], 'ref.png', { type: 'image/png' })
    );
    await waitFor(() =>
      expect(mocks.add).toHaveBeenCalledWith({
        kind: 'MEDIA',
        title: 'ref.png',
        url: 'media://9',
      })
    );
  });

  it('QA1-9 거절: 올리기가 실패하면 참고자료를 만들지 않는다', async () => {
    const user = userEvent.setup();
    mocks.uploadImportPhoto.mockRejectedValue(new Error('x'));
    renderWithProviders(<ReferenceDrawer pageId={5} />);
    await user.upload(
      screen.getByTestId('reference-photo-input'),
      new File(['x'], 'ref.png', { type: 'image/png' })
    );
    await waitFor(() => expect(mocks.uploadImportPhoto).toHaveBeenCalled());
    expect(mocks.add).not.toHaveBeenCalled();
  });
});
