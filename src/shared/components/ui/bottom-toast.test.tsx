import { toast } from 'react-toastify';

import { ToastProvider } from '@/providers/toast-provider';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { dismissBottomToast, showBottomToast } from './bottom-toast';

const Host = ToastProvider;

describe('하단 알림 (PR-3 사진 알림 결함)', () => {
  afterEach(() => {
    document.body.removeAttribute('data-note-photo-editing');
  });

  it('TC-320-T1 저절로 닫히는 알림에는 닫기 X 가 없다(시안 toast)', async () => {
    render(<Host />);
    act(() => showBottomToast('사진을 붙였어요'));
    await screen.findByText('사진을 붙였어요');
    expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();
  });

  it('sensitive 알림은 글을 녹화에서 가리고, 다음 보통 알림은 가리지 않는다', async () => {
    render(<Host />);
    act(() => showBottomToast('가릴 글', { sensitive: true }));
    expect(await screen.findByText('가릴 글')).toHaveAttribute(
      'data-clarity-mask',
      'true'
    );
    act(() => showBottomToast('보통 글'));
    expect(await screen.findByText('보통 글')).not.toHaveAttribute(
      'data-clarity-mask'
    );
  });

  it('TC-320-T2 같은 id 로 다시 띄우면 알림이 겹치지 않고 그 자리에서 글만 바뀐다', async () => {
    render(<Host />);
    act(() =>
      showBottomToast('사진 올리는 중', { toastId: 'u', persist: true })
    );
    await screen.findByText('사진 올리는 중');
    act(() => showBottomToast('사진을 붙였어요', { toastId: 'u' }));
    await screen.findByText('사진을 붙였어요');
    expect(screen.queryByText('사진 올리는 중')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(1);
  });

  it('TC-320-T3 사진 알림이 떠 있는 동안에만 튜토리얼 카드를 가리는 표시가 켜지고, 알림이 닫히면 꺼진다', async () => {
    render(<Host />);
    act(() =>
      showBottomToast('사진을 뺐어요', {
        aboveTools: true,
        photo: true,
        persist: true,
      })
    );
    await screen.findByText('사진을 뺐어요');
    expect(document.body).toHaveAttribute('data-note-photo-editing', 'true');
    act(() => screen.getByRole('button', { name: '닫기' }).click());
    await waitFor(() =>
      expect(document.body).not.toHaveAttribute('data-note-photo-editing')
    );
  });

  it('TC-320-T4 사진 알림이 아닌 도구 막대 위 알림(펜 첫 접촉)은 튜토리얼 카드를 가리지 않는다', async () => {
    render(<Host />);
    act(() =>
      showBottomToast('펜이 닿았어요. 이제 손가락으로는 화면을 넘겨요', {
        aboveTools: true,
      })
    );
    await screen.findByText(/펜이 닿았어요/);
    expect(document.body).not.toHaveAttribute('data-note-photo-editing');
  });

  it('TC-320-T5 알림은 한 번에 하나만 뜨고 새 알림이 이전 알림을 그 자리에서 대체한다(스테이징 12-18: 세 개가 쌓임)', async () => {
    render(<Host />);
    act(() => showBottomToast('사진을 붙였어요', { photo: true }));
    await screen.findByText('사진을 붙였어요');
    act(() => showBottomToast('펜이 닿았어요', { aboveTools: true }));
    act(() =>
      showBottomToast('사진을 뺐어요', {
        photo: true,
        action: { label: '되돌리기', onClick: () => undefined },
      })
    );
    await screen.findByText('사진을 뺐어요');
    expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(1);
    expect(screen.queryByText('사진을 붙였어요')).not.toBeInTheDocument();
    expect(screen.queryByText('펜이 닿았어요')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();
  });

  it('TC-320-T6 올리는 중 알림이 붙였어요로 바뀐 뒤에는 3초 안에 저절로 닫힌다(스테이징 12-18: 안 닫힘)', async () => {
    const dismiss = vi.spyOn(toast, 'dismiss');
    try {
      render(<Host />);
      act(() =>
        showBottomToast('사진 올리는 중', { photo: true, persist: true })
      );
      await screen.findByText('사진 올리는 중');
      // 올리는 중에는 닫히지 않는다
      await new Promise((resolve) => setTimeout(resolve, 3400));
      expect(dismiss).not.toHaveBeenCalled();
      expect(screen.getByText('사진 올리는 중')).toBeInTheDocument();
      act(() => showBottomToast('사진을 붙였어요', { photo: true }));
      await screen.findByText('사진을 붙였어요');
      // 알림은 같은 자리에서 글만 바뀌고, 바뀐 시점부터 3초 뒤에 닫힘이 걸린다
      expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(1);
      await waitFor(() => expect(dismiss).toHaveBeenCalledTimes(1), {
        timeout: 5000,
      });
    } finally {
      dismiss.mockRestore();
    }
  }, 15000);

  it('TC-320-T7 사진 알림이 고른 사진과 겹치는 자리면 위쪽으로 옮겨 사진·손잡이를 가리지 않는다(390 12-18)', async () => {
    const photo = document.createElement('div');
    photo.setAttribute('data-testid', 'note-photo');
    photo.setAttribute('data-selected', 'true');
    document.body.appendChild(photo);
    const original = Element.prototype.getBoundingClientRect;
    const rect = (top: number, height: number, left = 50, width = 290) =>
      ({
        top,
        bottom: top + height,
        left,
        right: left + width,
        width,
        height,
        x: left,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        if (this === photo) return rect(300, 200);
        if (this.getAttribute('data-testid') === 'bottom-toast') {
          const shifted = (this as HTMLElement).style.transform;
          const dy = shifted ? Number(/-?\d+(\.\d+)?/.exec(shifted)?.[0]) : 0;
          return rect(520 + dy, 56, 30, 322);
        }
        return original.call(this);
      });
    try {
      render(<Host />);
      act(() =>
        showBottomToast('사진을 붙였어요', { aboveTools: true, photo: true })
      );
      const toastEl = await screen.findByTestId('bottom-toast');
      await waitFor(() =>
        expect(toastEl).toHaveAttribute('data-placement', 'top')
      );
    } finally {
      spy.mockRestore();
      photo.remove();
    }
  });

  it('TC-320-T8 남겨 둘 알림은 다른 알림이 덮어도 그 알림이 닫히면 다시 뜨고, 거두면 끝난다', async () => {
    render(<Host />);
    act(() =>
      showBottomToast('먼저 저장했어요', {
        persist: true,
        keep: true,
        toastId: 'conflict',
      })
    );
    await screen.findByText('먼저 저장했어요');
    act(() => showBottomToast('초안을 줄였어요'));
    await screen.findByText('초안을 줄였어요');
    await screen.findByText('먼저 저장했어요', undefined, { timeout: 5000 });
    const dismiss = vi.spyOn(toast, 'dismiss');
    try {
      act(() => dismissBottomToast('conflict'));
      act(() => showBottomToast('저장했어요'));
      await screen.findByText('저장했어요');
      // 닫히는 동작은 jsdom 에서 끝나지 않아 남은 요소 수로 본다: 새 알림이 닫힌 뒤에 다시 늘지 않아야 한다.
      const before = screen.queryAllByText('먼저 저장했어요').length;
      dismiss.mockClear();
      await waitFor(() => expect(dismiss).toHaveBeenCalled(), {
        timeout: 5000,
      });
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(
        screen.queryAllByText('먼저 저장했어요').length
      ).toBeLessThanOrEqual(before);
    } finally {
      dismiss.mockRestore();
    }
  }, 15000);
});

describe('알림 글 줄바꿈', () => {
  it('TC-320-T3 낱말 가운데에서 끊지 않고, 긴 낱말만 넘치지 않게 끊는다', async () => {
    render(<Host />);
    act(() => showBottomToast('선생님에게 보내 주세요'));

    expect(await screen.findByText('선생님에게 보내 주세요')).toHaveClass(
      'break-keep',
      'break-words'
    );
  });
});
