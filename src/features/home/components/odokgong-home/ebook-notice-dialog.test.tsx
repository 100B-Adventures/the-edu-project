import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';

import { EbookNoticeDialog } from './ebook-notice-dialog';

describe('전자책 안내 창(시안 3.1.9 home.html 가운데 창)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  test('T-EBN-1 첫 진입에 안내 창이 뜨고 전자책 받기가 /ebook 으로 간다', () => {
    render(<EbookNoticeDialog />);
    expect(screen.getByRole('dialog', { name: '전자책 안내' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '전자책 받기' })).toHaveAttribute(
      'href',
      '/ebook'
    );
  });

  test('T-EBN-2 7일 동안 보지 않기를 누르면 닫히고 다음 진입에 안 뜬다', () => {
    const { unmount } = render(<EbookNoticeDialog />);
    fireEvent.click(screen.getByRole('button', { name: '7일 동안 보지 않기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    render(<EbookNoticeDialog />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-3 닫기는 이번만 닫고, 1:1 경로(entry)로 들어오면 안 뜬다', () => {
    const { unmount } = render(<EbookNoticeDialog />);
    fireEvent.click(screen.getAllByRole('button', { name: '닫기' })[0]!);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    const second = render(<EbookNoticeDialog />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    second.unmount();
    window.history.pushState({}, '', '/?entry=lesson');
    render(<EbookNoticeDialog />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
