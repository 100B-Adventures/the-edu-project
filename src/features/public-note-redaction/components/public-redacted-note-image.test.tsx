import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PublicRedactedNoteImage } from './public-redacted-note-image';

describe('TC-REDACT-03 공개 뷰어 URL 분리 계약', () => {
  it('[정상] backend가 준 redacted URL만 공개 이미지 src로 사용한다', () => {
    const { container } = render(
      <PublicRedactedNoteImage
        redactedImageUrl="https://cdn.example.test/redacted/copy.png"
        alt="가림된 공개 풀이"
      />
    );

    expect(screen.getByRole('img', { name: '가림된 공개 풀이' })).toHaveAttribute(
      'src',
      'https://cdn.example.test/redacted/copy.png'
    );
    expect(container.innerHTML).not.toContain('private-source');
  });

  it('[거절] 런타임에서 주입한 원본 src와 srcSet도 공개 URL을 덮지 못한다', () => {
    const unsafeRuntimeProps = {
      src: 'https://private.example.test/original.png',
      srcSet: 'https://private.example.test/original@2x.png 2x',
    } as unknown as Omit<
      ComponentProps<typeof PublicRedactedNoteImage>,
      'redactedImageUrl' | 'alt'
    >;

    render(
      <PublicRedactedNoteImage
        {...unsafeRuntimeProps}
        redactedImageUrl="https://cdn.example.test/redacted/copy.png"
        alt="가림된 공개 풀이"
      />
    );

    const image = screen.getByRole('img', { name: '가림된 공개 풀이' });
    expect(image).toHaveAttribute(
      'src',
      'https://cdn.example.test/redacted/copy.png'
    );
    expect(image).not.toHaveAttribute('srcset');
  });
});

