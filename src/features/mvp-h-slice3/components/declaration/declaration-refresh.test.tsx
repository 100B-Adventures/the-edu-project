import { act, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { DeclarationList } from './declaration-list';

const mocks = vi.hoisted(() => ({ feed: vi.fn() }));

vi.mock('../../api/slice3.repository', () => ({
  slice3Repository: { feed: mocks.feed },
}));

const loadingText = '자기선언을 불러오는 중이에요';

describe('자기선언 목록 다시 읽기', () => {
  test('T-DCL-REFRESH 새 글을 올려 다시 읽는 동안 보던 목록 자리를 불러오는 중으로 바꾸지 않는다', async () => {
    mocks.feed.mockResolvedValueOnce([]);
    const view = render(
      <DeclarationList
        refreshKey={0}
        onJoin={() => {}}
      />
    );
    expect(await screen.findByText('아직 올라온 다짐이 없어요')).toBeVisible();
    mocks.feed.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => {
      view.rerender(
        <DeclarationList
          refreshKey={1}
          onJoin={() => {}}
        />
      );
    });
    expect(mocks.feed).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(loadingText)).toBeNull();
  });
});
