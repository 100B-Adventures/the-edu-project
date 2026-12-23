import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, within } from '@testing-library/react';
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

const saved: Declaration = {
  id: 9,
  kind: 'RESOLVE',
  body: '레벨 테스트 다짐',
  redactedPreview: '레벨 테스트 다짐',
  visibility: 'PRIVATE',
  evalStatus: 'NONE',
  evaluation: null,
  photoMediaId: null,
  photoUrl: null,
};

const saveOne = async (returnToLevel: boolean) => {
  renderWithProviders(
    <DeclarationComposer
      kind="RESOLVE"
      onKindChange={() => {}}
      onChanged={() => {}}
      returnToLevel={returnToLevel}
    />
  );
  const composer = await screen.findByTestId('declare-composer');
  fireEvent.change(within(composer).getByLabelText('자기선언 한 줄과 본문'), {
    target: { value: '레벨 테스트 다짐' },
  });
  fireEvent.click(
    within(composer).getByRole('button', { name: '나만 보기로 저장' })
  );
};

describe('M99 선언을 저장한 뒤 레벨 테스트(AI 분석)로 돌아오는 길', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mocks.createDeclaration.mockResolvedValue(saved);
  });

  test('T-M99-1 레벨 테스트에서 왔으면 저장 뒤 /level 로 가는 링크가 나온다', async () => {
    await saveOne(true);
    expect(
      await screen.findByRole('link', { name: /레벨 테스트로 돌아가기/ })
    ).toHaveAttribute('href', '/level');
  });

  test('T-M99-2 레벨 테스트에서 오지 않았으면 링크가 없다', async () => {
    await saveOne(false);
    await screen.findByText('나만 보기로 저장했어요');
    expect(screen.queryByTestId('declare-back-to-level')).toBeNull();
  });
});
