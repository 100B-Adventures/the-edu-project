import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { OgCard } from './og-card';

describe('링크 미리보기 카드', () => {
  it('로고의 대체 글은 서비스 이름 오독공이다', () => {
    render(
      <OgCard
        title="제목"
        imageSrc="/a.png"
        logoSrc="/logo.png"
      />
    );
    expect(screen.getByRole('img', { name: '오독공' })).toBeInTheDocument();
  });
});
