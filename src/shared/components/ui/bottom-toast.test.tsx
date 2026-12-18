import { ToastProvider } from '@/providers/toast-provider';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { showBottomToast } from './bottom-toast';

const Host = ToastProvider;

describe('하단 알림 (PR-3 사진 알림 결함)', () => {
  afterEach(() => {
    document.body.removeAttribute('data-note-photo-editing');
  });

  it('TC-320-T1 알림에는 닫기 단추가 하나만 있다', async () => {
    render(<Host />);
    act(() => showBottomToast('사진을 붙였어요'));
    await screen.findByText('사진을 붙였어요');
    expect(screen.getAllByRole('button', { name: '닫기' })).toHaveLength(1);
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
      showBottomToast('사진을 뺐어요', { aboveTools: true, photo: true })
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
});
