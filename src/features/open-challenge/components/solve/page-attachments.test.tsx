import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PageAttachmentList, usePageAttachments } from './page-attachments';

vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  showBottomToast: vi.fn(),
}));

const item = {
  id: 'teacher-board-4',
  title: '미분계수 판서 사진',
  kind: 'image' as const,
  thumb: 'https://cdn.example/board.png',
};

describe('페이지에 붙이기 (A091·A268·A275)', () => {
  it('[ATT-1] 같은 자료는 한 번만 붙고 떼면 사라진다', () => {
    const { result } = renderHook(() => usePageAttachments());
    act(() => result.current.attach(item));
    act(() => result.current.attach(item));
    expect(result.current.items).toHaveLength(1);
    act(() => result.current.detach(item.id));
    expect(result.current.items).toHaveLength(0);
  });

  it('[ATT-2] 붙인 자료는 페이지 위에 그림으로 보이고 떼기 단추가 동작한다', async () => {
    const onDetach = vi.fn();
    render(
      <PageAttachmentList
        items={[item]}
        onDetach={onDetach}
      />
    );
    expect(
      screen.getByAltText('페이지에 붙인 미분계수 판서 사진')
    ).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/붙인 것 떼기/));
    expect(onDetach).toHaveBeenCalledWith('teacher-board-4');
  });

  it('[ATT-3] 붙인 것이 없으면 아무것도 그리지 않는다', () => {
    const { container } = render(
      <PageAttachmentList
        items={[]}
        onDetach={() => undefined}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
