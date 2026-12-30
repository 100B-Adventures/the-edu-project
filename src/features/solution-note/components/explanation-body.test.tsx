import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ExplanationBody } from './explanation-body';

const failed = (code: string) =>
  ({
    isPending: false,
    isError: true,
    data: undefined,
    refetch: vi.fn(),
    error: Object.assign(new Error(code), {
      isAxiosError: true,
      response: { status: 404, data: { code, message: code } },
    }),
  }) as never;

describe('풀이노트 해설 창 오류', () => {
  it('EXPL-NONE 해설 글이 없는 문제는 오류가 아니라 없음 상태를 보인다', () => {
    render(<ExplanationBody explanationQuery={failed('SOLUTION_NOT_AVAILABLE')} />);
    expect(screen.getByTestId('explanation-none')).toHaveTextContent(
      '해설이 아직 없어요'
    );
    expect(screen.queryByTestId('explanation-error')).toBeNull();
  });

  it('EXPL-ERR 다른 실패는 다시 시도 상태 그대로다', () => {
    render(<ExplanationBody explanationQuery={failed('INTERNAL_ERROR')} />);
    expect(screen.getByTestId('explanation-error')).toBeInTheDocument();
    expect(screen.queryByTestId('explanation-none')).toBeNull();
  });
});
