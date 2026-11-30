import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LessonBody, isVideoReference } from './lesson-video-placeholder';

vi.mock('@/shared/components/markdown', () => ({
  MathMarkdown: ({ content }: { content: string }) => (
    <div data-testid="markdown">{content}</div>
  ),
}));

const THUMB = 'https://cdn0000.airklass.com/videos/0000428465/s.jpg';

describe('LessonBody 영상 임시 처리', () => {
  it('숫자 영상 ID 는 글로 그리지 않고 썸네일과 안내를 보인다', () => {
    render(
      <LessonBody
        contentRef="0000428465"
        thumbnailUrl={THUMB}
        title="1차시"
      />
    );
    expect(screen.queryByText('0000428465')).toBeNull();
    expect(screen.queryByTestId('markdown')).toBeNull();
    expect(screen.getByAltText('1차시 썸네일')).toHaveProperty('src', THUMB);
    expect(screen.getByText('영상은 준비 중이에요.')).toBeTruthy();
  });

  it('http(s) URL 도 같은 처리', () => {
    render(
      <LessonBody
        contentRef="https://example.com/v/1"
        thumbnailUrl={null}
        title="2차시"
      />
    );
    expect(screen.queryByText('https://example.com/v/1')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('영상은 준비 중이에요.')).toBeTruthy();
  });

  it('마크다운 본문은 기존대로 MathMarkdown', () => {
    render(
      <LessonBody
        contentRef="## Day 1 풀이 123456"
        thumbnailUrl={THUMB}
        title="3차시"
      />
    );
    expect(screen.getByTestId('markdown').textContent).toBe(
      '## Day 1 풀이 123456'
    );
    expect(screen.queryByText('영상은 준비 중이에요.')).toBeNull();
  });

  it('null/빈 값은 콘텐츠 준비 중', () => {
    const { rerender } = render(
      <LessonBody contentRef={null} thumbnailUrl={null} title="x" />
    );
    expect(screen.getByText('콘텐츠 준비 중이에요.')).toBeTruthy();
    rerender(<LessonBody contentRef="  " thumbnailUrl={null} title="x" />);
    expect(screen.getByText('콘텐츠 준비 중이에요.')).toBeTruthy();
  });

  it('판별 경계: 5자리 숫자는 영상 ID 아님', () => {
    expect(isVideoReference('12345')).toBe(false);
    expect(isVideoReference('123456')).toBe(true);
  });
});
