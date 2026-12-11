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
    const spy = vi.spyOn(slice3Repository, 'cheerDeclaration').mockResolvedValue(undefined as never);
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
    vi.spyOn(slice3Repository, 'cheerDeclaration').mockRejectedValue(new Error('401'));
    render(<DeclarationCard item={item} onJoin={() => undefined} />);
    const button = screen.getByTestId('declare-cheers');
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'));
    expect(button).toHaveTextContent('응원 3');
  });
  it('T-ELM-DC3 비로그인은 요청 없이 로그인 시트가 뜨고 응원 수는 그대로다(AC-71j)', () => {
    const spy = vi.spyOn(slice3Repository, 'cheerDeclaration');
    spy.mockClear();
    render(<DeclarationCard item={item} onJoin={() => undefined} signedIn={false} />);
    const button = screen.getByTestId('declare-cheers');
    fireEvent.click(button);
    expect(spy).not.toHaveBeenCalled();
    expect(button).toHaveTextContent('응원 3');
    expect(screen.getByText('로그인하면 응원할 수 있어요')).toBeInTheDocument();
    expect(screen.getByText('로그인한 뒤에는 이 글로 바로 돌아와요.')).toBeInTheDocument();
  });
  it('T-ELM-DC4 신고는 사유를 고른 뒤에만 보내고 내 글(404)은 이유를 알려 준다', async () => {
    const spy = vi.spyOn(slice3Repository, 'reportContent').mockRejectedValue(
      Object.assign(new Error('404'), { isAxiosError: true, response: { status: 404 } })
    );
    render(<DeclarationCard item={item} onJoin={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: '신고' }));
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByText('신고 사유를 고르면 운영팀이 봐요')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '부적절한 글이에요' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith('DECLARATION', 7, 'INAPPROPRIATE'));
    expect(await screen.findByText(/신고할 수 없어요/)).toBeInTheDocument();
  });
});
