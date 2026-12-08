import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { Declaration } from '../../model/types';
import { DeclarationComposer } from './declaration-composer';

const mocks = vi.hoisted(() => ({
  createDeclaration: vi.fn(),
  uploadDeclarationPhoto: vi.fn(),
  getDeclaration: vi.fn(),
  publishDeclaration: vi.fn(),
}));

vi.mock('../../api/slice3.repository', () => ({ slice3Repository: mocks }));

const saved = (over: Partial<Declaration> = {}): Declaration => ({
  id: 7,
  kind: 'RESOLVE',
  body: '사진과 함께',
  redactedPreview: '사진과 함께',
  visibility: 'PRIVATE',
  evalStatus: 'NONE',
  evaluation: null,
  photoMediaId: 'media-key-1',
  photoUrl: 'https://img.example/declaration-7.png',
  ...over,
});

const renderComposer = () =>
  renderWithProviders(
    <DeclarationComposer
      kind="RESOLVE"
      onKindChange={() => {}}
      onChanged={() => {}}
    />
  );

const writeAndSave = async (withPhoto: boolean) => {
  const composer = await screen.findByTestId('declare-composer');
  fireEvent.change(within(composer).getByLabelText('자기선언 한 줄과 본문'), {
    target: { value: '사진과 함께' },
  });
  if (withPhoto) {
    fireEvent.change(within(composer).getByTestId('declare-photo-input'), {
      target: { files: [new File(['x'], 'pad.png', { type: 'image/png' })] },
    });
    await within(composer).findByAltText('올릴 사진 미리보기');
  }
  fireEvent.click(
    within(composer).getByRole('button', { name: '비공개하고 다짐하기' })
  );
  return composer;
};

describe('자기선언 저장 뒤 본인 화면 사진(D9-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    mocks.uploadDeclarationPhoto.mockResolvedValue('media-key-1');
  });

  test('T-D9-01-1 저장 응답의 photoUrl 로 저장 카드에 사진이 나온다', async () => {
    mocks.createDeclaration.mockResolvedValue(saved());
    renderComposer();
    await writeAndSave(true);
    const photo = await screen.findByTestId('declare-saved-photo');
    expect(within(photo).getByAltText('내가 올린 사진')).toHaveAttribute(
      'src',
      'https://img.example/declaration-7.png'
    );
    expect(mocks.getDeclaration).not.toHaveBeenCalled();
  });

  test('T-D9-01-2 저장 응답에 photoUrl 이 비어 있으면 한 건 조회로 채워 사진을 보인다', async () => {
    mocks.createDeclaration.mockResolvedValue(saved({ photoUrl: null }));
    mocks.getDeclaration.mockResolvedValue(saved());
    renderComposer();
    await writeAndSave(true);
    expect(await screen.findByTestId('declare-saved-photo')).toBeInTheDocument();
    expect(mocks.getDeclaration).toHaveBeenCalledWith(7);
  });

  test('T-D9-01-3 새로고침해도 방금 저장한 선언의 사진이 다시 보인다', async () => {
    window.sessionStorage.setItem('declare-last-saved-id', '7');
    mocks.getDeclaration.mockResolvedValue(saved());
    renderComposer();
    expect(await screen.findByTestId('declare-saved-photo')).toBeInTheDocument();
    expect(mocks.getDeclaration).toHaveBeenCalledWith(7);
  });

  test('T-D9-01-4 사진 없이 저장하면 사진 칸을 만들지 않고, 조회에 실패해도 저장 결과는 남는다', async () => {
    mocks.createDeclaration.mockResolvedValue(
      saved({ photoMediaId: null, photoUrl: null })
    );
    renderComposer();
    await writeAndSave(false);
    await screen.findByTestId('declare-saved');
    expect(screen.queryByTestId('declare-saved-photo')).toBeNull();
    expect(mocks.getDeclaration).not.toHaveBeenCalled();
  });

  test('T-D9-01-5 기억한 선언을 읽지 못하면 조용히 비우고 저장 카드를 만들지 않는다', async () => {
    window.sessionStorage.setItem('declare-last-saved-id', '9');
    mocks.getDeclaration.mockRejectedValue(new Error('404'));
    renderComposer();
    await waitFor(() =>
      expect(window.sessionStorage.getItem('declare-last-saved-id')).toBeNull()
    );
    expect(screen.queryByTestId('declare-saved')).toBeNull();
  });
});
