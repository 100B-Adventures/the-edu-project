import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ReferenceVideos } from './reference-videos';

describe('학생 스터디룸 참고 영상 칸', () => {
  it('REF-VID-1 링크가 있으면 제목과 주소가 걸린 줄로 보이고 빈 문구는 없다', () => {
    render(
      <ReferenceVideos
        links={[
          { id: 1, url: 'https://youtu.be/abc', title: '외분점 3분 정리' },
          { id: 2, url: 'https://youtu.be/def', title: '' },
        ]}
      />
    );
    const first = screen.getByRole('link', { name: /외분점 3분 정리/ });
    expect(first).toHaveAttribute('href', 'https://youtu.be/abc');
    expect(screen.getByRole('link', { name: /youtu.be\/def/ })).toBeVisible();
    expect(screen.queryByText(/연결된 영상이 없어요/)).toBeNull();
  });
  it('REF-VID-2 하나도 없을 때만 빈 문구를 보인다', () => {
    render(<ReferenceVideos links={[]} />);
    expect(screen.getByText('이 수업에 연결된 영상이 없어요.')).toBeVisible();
    expect(screen.queryByTestId('lesson-video-list')).toBeNull();
  });
  it('REF-VID-3 불러오는 중에는 빈 문구 대신 자리표시를 보인다', () => {
    render(
      <ReferenceVideos
        links={[]}
        loading
      />
    );
    expect(screen.getByTestId('lesson-video-loading')).toBeVisible();
    expect(screen.queryByText(/연결된 영상이 없어요/)).toBeNull();
  });
});
