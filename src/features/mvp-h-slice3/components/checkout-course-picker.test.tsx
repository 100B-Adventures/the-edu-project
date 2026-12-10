import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CheckoutCoursePicker, courseChoices } from './checkout-parts';

const offers = {
  ebook: { courseId: 3, productId: 31 },
  program: { courseId: 5, productId: 51 },
};

describe('결제 코스 바꾸기(FDD §20.4.3 CK1, 3.1.9 checkout.html:58)', () => {
  it('T-ELM-CK1 전자책 ↔ 58일이 서로 바뀌는 링크와 선택 표시', () => {
    const choices = courseChoices(offers, 5);
    expect(choices.map((c) => [c.key, c.selected])).toEqual([
      ['ebook', false],
      ['program', true],
    ]);
    render(<CheckoutCoursePicker choices={choices} />);
    expect(
      screen.getByRole('link', { name: '개념노트 전자책' })
    ).toHaveAttribute('href', '/checkout?courseId=3&productId=31');
    expect(
      screen.getByRole('link', { name: '58일 프로그램 4기' })
    ).toHaveAttribute('aria-current', 'true');
  });
  it('T-ELM-CK1 거절: 한쪽 상품이 없으면 고르기를 그리지 않는다', () => {
    const choices = courseChoices({ ebook: null, program: offers.program }, 5);
    const { container } = render(<CheckoutCoursePicker choices={choices} />);
    expect(container).toBeEmptyDOMElement();
  });
});
