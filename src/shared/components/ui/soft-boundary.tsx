'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = {
  /** 안쪽이 그리다 던지면 화면 전체 오류 대신 이 자리만 대신 보인다. */
  fallback: ReactNode;
  children: ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
};

/** 한 영역의 그리기 예외가 페이지 전체("에러 발생")로 번지지 않게 막는 경계. */
export class SoftBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
