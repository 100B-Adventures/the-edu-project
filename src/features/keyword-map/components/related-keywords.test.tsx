import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RelatedKeywordLinks } from './related-keywords';

describe('FR-50 노트의 이어진 개념 계약', () => {
  it('T-FR50-RELATED-1 최대 3개를 보이고 누르면 해당 키워드가 가운데인 지도 경로로 간다', () => {
    render(
      <RelatedKeywordLinks
        keywords={[
          { id: 1, name: '미분', weight: 4 },
          { id: 2, name: '접선', weight: 3 },
          { id: 3, name: '극값', weight: 2 },
          { id: 4, name: '함수', weight: 1 },
        ]}
      />
    );

    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.getByRole('link', { name: '미분' })).toHaveAttribute(
      'href',
      '/learning/keyword-map?keyword=1'
    );
    expect(screen.queryByText('함수')).not.toBeInTheDocument();
  });

  it('T-FR50-RELATED-2 이어진 개념이 없으면 빈 상자를 만들지 않는다', () => {
    const { container } = render(<RelatedKeywordLinks keywords={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
