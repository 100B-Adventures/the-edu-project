import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { slice3Repository } from '../../api/slice3.repository';
import type { FeedItem } from '../../model/types';
import { DeclarationCard } from './declaration-list';

const item = {
  id: 7,
  kind: 'DECLARATION',
  title: '',
  preview: '이번 달 미분을 끝낸다. 매일 한 단원',
  cheers: 3,
  best: false,
  noteKind: null,
  source: null,
  redactedImageUrl: null,
  declarationKind: null,
} as unknown as FeedItem;

describe('자기선언 응원(FDD §20.4.4 DC2, 3.1.9 declare.html)', () => {
  it('T-ELM-DC2 누르면 응원 수가 오르고 같은 카드에서 두 번째는 올리지 않는다', async () => {
    const spy = vi.spyOn(slice3Repository, 'cheer').mockResolvedValue(undefined as never);
    render(<DeclarationCard item={item} onJoin={() => undefined} />);
    const button = screen.getByTestId('declare-cheers');
    expect(button).toHaveTextContent('응원 3');
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveTextContent('응원 4'));
    fireEvent.click(button);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(7);
  });
  it('T-ELM-DC2 거절: 응원 요청이 실패하면 수가 오르지 않는다', async () => {
    vi.spyOn(slice3Repository, 'cheer').mockRejectedValue(new Error('401'));
    render(<DeclarationCard item={item} onJoin={() => undefined} />);
    const button = screen.getByTestId('declare-cheers');
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'));
    expect(button).toHaveTextContent('응원 3');
  });
});
