'use client';

import { useEffect } from 'react';

import { captureFirstTouch } from '@/shared/lib/analytics/first-touch';

/** 처음 들어온 주소의 utm 을 적어 둔다. 화면에는 아무것도 그리지 않는다. */
export const FirstTouchCapture = () => {
  useEffect(() => {
    captureFirstTouch();
  }, []);
  return null;
};
