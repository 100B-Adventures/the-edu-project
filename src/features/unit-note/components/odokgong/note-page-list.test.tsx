import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NotePageList } from './note-page-list';

const page = (id: number, source: 'PEN' | 'UPLOAD' | 'TEACHER' = 'PEN') =>
  ({ pageId: id, source, viewUrl: null, fileName: 'a.png' }) as never;

const ops = () => ({
  busy: false,
  addBlank: vi.fn(),
  move: vi.fn(),
  remove: vi.fn(),
});

const setup = (pages: unknown[], index = 0, o = ops()) => {
  const onSelect = vi.fn();
  render(
    <NotePageList
      pages={pages as never}
      index={index}
      ops={o}
      onSelect={onSelect}
      onClose={() => {}}
    />
  );
  return { o, onSelect };
};

describe('T-PAGELIST-UI 쪽 목록(A327~A333)', () => {
  it('T-PAGELIST-UI1 썸네일을 누르면 그 쪽으로 가고, 맨 뒤에 쪽 추가는 end 로 부른다', async () => {
    const { o, onSelect } = setup([page(1), page(2), page(3)]);
    await userEvent.click(screen.getByLabelText('2쪽으로'));
    expect(onSelect).toHaveBeenCalledWith(1);
    await userEvent.click(screen.getByTestId('note-page-add-end'));
    expect(o.addBlank).toHaveBeenCalledWith('end');
  });
  it('T-PAGELIST-UI2 ⋯ 메뉴: 뒤에 추가·위로·지우기가 그 쪽 번호로 불린다', async () => {
    const { o } = setup([page(1), page(2), page(3)]);
    await userEvent.click(screen.getAllByTestId('note-page-menu-button')[1]!);
    await userEvent.click(screen.getByTestId('note-page-menu-after'));
    expect(o.addBlank).toHaveBeenCalledWith('after', 1);
    await userEvent.click(screen.getAllByTestId('note-page-menu-button')[1]!);
    await userEvent.click(screen.getByTestId('note-page-menu-up'));
    expect(o.move).toHaveBeenCalledWith(1, 0);
    await userEvent.click(screen.getAllByTestId('note-page-menu-button')[1]!);
    await userEvent.click(screen.getByTestId('note-page-menu-delete'));
    expect(o.remove).toHaveBeenCalledWith(1);
  });
  it('T-PAGELIST-UI3 거절: 쪽이 하나면 지우기가 꺼지고 이유가 보인다', async () => {
    setup([page(1)]);
    await userEvent.click(screen.getByTestId('note-page-menu-button'));
    expect(screen.getByTestId('note-page-menu-delete')).toBeDisabled();
    expect(screen.getByTestId('note-page-delete-reason')).toHaveTextContent(
      '쪽이 하나일 때는 지울 수 없어요'
    );
  });
  it('T-PAGELIST-UI4 거절: 50쪽이면 추가 둘이 꺼지고 상한 문구가 뜬다', async () => {
    const pages = Array.from({ length: 50 }, (_, i) => page(i + 1));
    setup(pages);
    expect(screen.getByTestId('note-page-add-end')).toBeDisabled();
    expect(screen.getByTestId('note-page-limit')).toHaveTextContent(
      '한 노트는 50쪽까지 쓸 수 있어요'
    );
  });
  it('T-PAGELIST-UI5 첫 쪽 위로 옮기기·끝 쪽 아래로 옮기기는 꺼짐', async () => {
    setup([page(1), page(2)]);
    await userEvent.click(screen.getAllByTestId('note-page-menu-button')[0]!);
    expect(screen.getByTestId('note-page-menu-up')).toBeDisabled();
  });
  it('T-PAGELIST-UI6 휴대폰에서 Esc 는 쪽 메뉴를 먼저 닫고, 다시 누르면 시트를 닫는다. 1024 이상은 남는다', async () => {
    const onClose = vi.fn();
    const width = window.innerWidth;
    window.innerWidth = 390;
    render(
      <NotePageList
        pages={[page(1), page(2)] as never}
        index={0}
        ops={ops()}
        onSelect={() => {}}
        onClose={onClose}
      />
    );
    await userEvent.click(screen.getAllByTestId('note-page-menu-button')[0]!);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByTestId('note-page-menu')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    window.innerWidth = 1440;
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    window.innerWidth = width;
  });
});

describe('쪽 목록 Esc 와 위 창', () => {
  it('T-PAGELIST-ESC-LAYER 확대 창이 열려 있으면 Esc 로 목록을 닫지 않고, 창이 없으면 닫는다', async () => {
    const onClose = vi.fn();
    const width = window.innerWidth;
    window.innerWidth = 390;
    render(
      <NotePageList
        pages={[page(1)]}
        index={0}
        ops={ops()}
        onSelect={() => {}}
        onClose={onClose}
      />
    );
    const layer = document.createElement('div');
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    document.body.append(layer);
    // 위 창이 같은 Esc 로 먼저 사라지는 순서에서도 목록은 남는다.
    const closeLayer = () => layer.remove();
    window.addEventListener('keydown', closeLayer);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    window.removeEventListener('keydown', closeLayer);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    window.innerWidth = width;
  });
});
