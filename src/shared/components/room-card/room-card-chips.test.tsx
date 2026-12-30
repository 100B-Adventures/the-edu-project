import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RoomCard } from './room-card';

describe('교무실 머리 카드', () => {
  it('T-TROOM-HERO-1 상태 칩은 머리 카드 안에 있고 진행률은 한 번만 그린다', () => {
    render(
      <RoomCard
        name="58일 방"
        artSrc="/studyroom/room-art.jpg"
        progress={{ label: '기간 진행', percent: 62 }}
        chips={<span data-testid="chip">오늘 미제출 3명</span>}
      />
    );
    expect(screen.getByTestId('chip').closest('section')).toContainElement(
      screen.getByRole('progressbar')
    );
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });
});
