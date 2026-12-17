'use client';

import { ToastContainer, cssTransition } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const FadeTransition = cssTransition({
  enter: 'toast-fade-enter',
  exit: 'toast-fade-exit',
});

export const ToastProvider = () => {
  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={3000}
      />
      <ToastContainer
        containerId="bottom-center"
        position="bottom-center"
        autoClose={3000}
        transition={FadeTransition}
        style={
          {
            bottom: '2.5rem',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'max-content',
            // 알림 사이 빈 자리가 아래 단추(도구 막대·저장)의 눌림을 가로채지 않게 한다. 알림 자체는 className 으로 다시 받는다.
            pointerEvents: 'none',
          } as React.CSSProperties
        }
      />
    </>
  );
};
