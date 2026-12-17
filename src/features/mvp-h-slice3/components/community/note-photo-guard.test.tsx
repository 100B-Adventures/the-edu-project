import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MIN_NOTE_PHOTO_WIDTH, useNotePhoto } from './note-photo-guard';

const Probe = ({ url }: { url: string | null }) => {
  const { photo, onLoad } = useNotePhoto(url);
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- 시험용 img
    <img
      src={photo}
      alt="사진"
      onLoad={onLoad}
    />
  ) : (
    <p>글 요약</p>
  );
};

const loadWith = (width: number) => {
  const img = screen.getByAltText('사진');
  Object.defineProperty(img, 'naturalWidth', { value: width });
  fireEvent.load(img);
};

describe('노트 사진 가드(디자인 QA 묶음 C: 48px 로고가 늘어난 블록)', () => {
  it('T-NP-1 정상 크기 사진은 그대로 그린다', () => {
    render(<Probe url="/a.png" />);
    loadWith(MIN_NOTE_PHOTO_WIDTH);
    expect(screen.getByAltText('사진')).toBeInTheDocument();
  });

  it('T-NP-2 거절: 48px 로고 같은 너무 작은 그림은 글 요약으로 돌린다', () => {
    render(<Probe url="/logo.png" />);
    loadWith(48);
    expect(screen.queryByAltText('사진')).toBeNull();
    expect(screen.getByText('글 요약')).toBeInTheDocument();
  });

  it('T-NP-3 거절: 1x1 자리표시 사진도 글 요약으로 돌린다', () => {
    render(<Probe url="/pixel.png" />);
    loadWith(1);
    expect(screen.getByText('글 요약')).toBeInTheDocument();
  });

  it('T-NP-4 주소가 없으면 처음부터 글 요약이다', () => {
    render(<Probe url={null} />);
    expect(screen.getByText('글 요약')).toBeInTheDocument();
  });

  it('T-NP-5 작은 그림으로 걸러진 뒤 같은 자리에서 정상 주소로 바뀌면 그 사진은 다시 그린다', () => {
    const { rerender } = render(<Probe url="/logo.png" />);
    loadWith(48);
    expect(screen.getByText('글 요약')).toBeInTheDocument();
    rerender(<Probe url="/real.png" />);
    expect(screen.getByAltText('사진')).toHaveAttribute('src', '/real.png');
  });
});
