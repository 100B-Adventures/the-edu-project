import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CommunityPills } from './community-nav';

describe('C11 커뮤니티 위 알약 줄', () => {
  it('T-C11-1 노트·영상·글 알약이 현재이고 자기선언은 /declarations/new 로 간다', () => {
    render(<CommunityPills />);
    expect(
      screen
        .getByRole('link', { name: '노트·영상·글' })
        .getAttribute('aria-current')
    ).toBe('page');
    expect(
      screen.getByRole('link', { name: '자기선언' }).getAttribute('href')
    ).toBe('/declarations/new');
  });
  it('T-C11-2 자기선언이 현재이면 그 알약만 현재 표시가 붙는다', () => {
    render(<CommunityPills current="declare" />);
    expect(
      screen
        .getByRole('link', { name: '자기선언' })
        .getAttribute('aria-current')
    ).toBe('page');
    expect(
      screen
        .getByRole('link', { name: '노트·영상·글' })
        .getAttribute('aria-current')
    ).toBeNull();
  });
});
