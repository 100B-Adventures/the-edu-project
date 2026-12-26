import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReferenceDrawer } from './reference-drawer';

const mocks = vi.hoisted(() => ({
  uploadImportPhoto: vi.fn(),
  add: vi.fn(),
  remove: vi.fn(() => new Promise<void>(() => undefined)),
  list: [] as { id: number; kind: string; title: string }[],
}));

vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadImportPhoto: mocks.uploadImportPhoto },
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNoteReferences: () => ({
    query: { data: mocks.list },
    add: { isPending: false, mutate: vi.fn(), mutateAsync: mocks.add },
    remove: { mutate: mocks.remove, mutateAsync: mocks.remove },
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
        mediaId: 9,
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

describe('참고자료 빼기 연속 누름', () => {
  afterEach(() => {
    cleanup();
    mocks.list = [];
  });

  it('T-REF-DEL-1 요청 중에는 다시 눌리지 않는다', async () => {
    const user = userEvent.setup();
    mocks.list = [{ id: 7, kind: 'URL', title: '영상' }];
    renderWithProviders(<ReferenceDrawer pageId={5} />);
    const button = screen.getByRole('button', { name: '빼기' });
    await user.click(button);
    await user.click(button);
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
  });

  it('T-REF-DEL-2 요청이 실패하면 다시 눌린다', async () => {
    const user = userEvent.setup();
    mocks.list = [{ id: 7, kind: 'URL', title: '영상' }];
    mocks.remove.mockClear();
    mocks.remove.mockRejectedValueOnce(new Error('x'));
    renderWithProviders(<ReferenceDrawer pageId={5} />);
    const button = screen.getByRole('button', { name: '빼기' });
    await user.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
});

describe('참고자료 빈 문구(FDD §20.4.16 NW11, 3.1.9 solve.html:841)', () => {
  it('T-ELM-NW11 링크·사진이 각각 0개면 그 종류의 안내가 나오고 있으면 빠진다', async () => {
    const { referenceEmptyLines } = await import('./reference-drawer');
    expect(referenceEmptyLines([])).toEqual([
      '아직 붙인 유튜브 링크가 없어요',
      '아직 올린 사진이 없어요',
    ]);
    expect(referenceEmptyLines(['URL'])).toEqual(['아직 올린 사진이 없어요']);
    expect(referenceEmptyLines(['URL', 'MEDIA'])).toEqual([]);
  });
});
