import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PublicNoteRedactionEditor } from './public-note-redaction-editor';

const SOURCE_IMAGE = {
  sourceImageId: 'f5d6baf1-0d48-43c9-b42b-33ab80a291f5',
  privateSourceImageUrl: '/mock-solutions/ebsi/4000.png',
  alt: '실제 풀이 이미지',
};
const SOURCE_SIZE = { width: 375, height: 324 };
const DISPLAY_SIZE = { width: 390, height: 336.96 };

const context = {
  clearRect: vi.fn(),
  drawImage: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
};

class TestPointerEvent extends MouseEvent {
  readonly pointerId: number;
  readonly pointerType: string;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? '';
  }
}

const loadSourceImage = () => {
  const image = screen.getByTestId('public-note-redaction-source-loader');
  Object.defineProperties(image, {
    naturalWidth: { configurable: true, value: SOURCE_SIZE.width },
    naturalHeight: { configurable: true, value: SOURCE_SIZE.height },
  });
  fireEvent.load(image);

  const canvas = screen.getByTestId('public-note-redaction-canvas');
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: DISPLAY_SIZE.width,
    bottom: DISPLAY_SIZE.height,
    width: DISPLAY_SIZE.width,
    height: DISPLAY_SIZE.height,
    toJSON: () => ({}),
  });
  return canvas;
};

const createRectangle = (canvas: HTMLElement) => {
  fireEvent.pointerDown(canvas, {
    pointerId: 7,
    pointerType: 'touch',
    button: 0,
    clientX: 39,
    clientY: 33.696,
  });
  fireEvent.pointerMove(canvas, {
    pointerId: 7,
    pointerType: 'touch',
    buttons: 1,
    clientX: 195,
    clientY: 168.48,
  });
  fireEvent.pointerUp(canvas, {
    pointerId: 7,
    pointerType: 'touch',
    button: 0,
    clientX: 195,
    clientY: 168.48,
  });
};

describe('TC-REDACT-02 공개 노트 가림 편집기 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('PointerEvent', TestPointerEvent);
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: vi.fn(() => context),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'setPointerCapture', {
      configurable: true,
      value: vi.fn(),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'hasPointerCapture', {
      configurable: true,
      value: vi.fn(() => true),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'releasePointerCapture', {
      configurable: true,
      value: vi.fn(),
    });
  });

  it('[정상] 실제 source URL을 읽고 원본 크기로 canvas 미리보기를 그린다', () => {
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const canvas = loadSourceImage();

    expect(canvas).toHaveAttribute('width', '375');
    expect(canvas).toHaveAttribute('height', '324');
    expect(screen.getByText('원본 375×324px')).toBeInTheDocument();
    expect(context.drawImage).toHaveBeenCalled();
  });

  it('[오류] source 이미지 로드 실패는 게시 행동을 닫고 오류를 알린다', () => {
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    fireEvent.error(
      screen.getByTestId('public-note-redaction-source-loader')
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      '원본 이미지를 불러오지 못했어요'
    );
    expect(screen.getByTestId('public-note-redaction-confirm')).toBeDisabled();
  });

  it('[정상] 390px 터치 드래그와 명시적 동의 뒤 정확한 원본 픽셀 rect를 반환한다', async () => {
    const onConfirm = vi.fn();
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );
    const canvas = loadSourceImage();
    createRectangle(canvas);

    expect(screen.getByText('가림 영역 1개')).toBeInTheDocument();
    expect(context.fillRect).toHaveBeenCalledWith(37, 32, 151, 130);

    const user = userEvent.setup();
    await user.click(screen.getByTestId('public-note-redaction-consent'));
    await user.click(screen.getByTestId('public-note-redaction-confirm'));

    expect(onConfirm).toHaveBeenCalledWith({
      sourceImageId: SOURCE_IMAGE.sourceImageId,
      sourceWidth: 375,
      sourceHeight: 324,
      rectangles: [
        expect.objectContaining({ x: 37, y: 32, width: 151, height: 130 }),
      ],
      consent: true,
    });
  });

  it('[거절] 동의 전에는 callback을 호출하지 않는다', async () => {
    const onConfirm = vi.fn();
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );
    loadSourceImage();

    await userEvent.click(screen.getByTestId('public-note-redaction-confirm'));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('[거절] 면적이 없는 터치는 삭제 가능한 가림 영역으로 남기지 않는다', () => {
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const canvas = loadSourceImage();

    fireEvent.pointerDown(canvas, {
      pointerId: 13,
      pointerType: 'touch',
      button: 0,
      clientX: 39,
      clientY: 33.696,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 13,
      pointerType: 'touch',
      button: 0,
      clientX: 39,
      clientY: 33.696,
    });

    expect(screen.getByText('가림 영역 0개')).toBeInTheDocument();
    expect(screen.getByTestId('public-note-redaction-delete')).toBeDisabled();
  });

  it('[정상] 선택 영역은 키보드 Delete로 삭제한다', () => {
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const canvas = loadSourceImage();
    createRectangle(canvas);

    fireEvent.keyDown(canvas, { key: 'Delete' });
    expect(screen.getByText('가림 영역 0개')).toBeInTheDocument();
  });

  it('[정상] 기존 가림 영역을 터치 드래그해 원본 픽셀 단위로 이동한다', async () => {
    const onConfirm = vi.fn();
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        initialRectangles={[
          { id: 'saved', x: 10, y: 20, width: 30, height: 40 },
        ]}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );
    const canvas = loadSourceImage();

    fireEvent.pointerDown(canvas, {
      pointerId: 11,
      pointerType: 'touch',
      button: 0,
      clientX: 20.8,
      clientY: 31.2,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 11,
      pointerType: 'touch',
      buttons: 1,
      clientX: 104,
      clientY: 124.8,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 11,
      pointerType: 'touch',
      button: 0,
      clientX: 104,
      clientY: 124.8,
    });

    const user = userEvent.setup();
    await user.click(screen.getByTestId('public-note-redaction-consent'));
    await user.click(screen.getByTestId('public-note-redaction-confirm'));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        rectangles: [
          { id: 'saved', x: 90, y: 110, width: 30, height: 40 },
        ],
      })
    );
  });

  it('[취소] 편집 중 사각형을 버리고 게시 callback 없이 원본을 유지한다', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        initialRectangles={[
          { id: 'saved', x: 10, y: 20, width: 30, height: 40 },
        ]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    const canvas = loadSourceImage();
    createRectangle(canvas);

    await userEvent.click(screen.getByTestId('public-note-redaction-cancel'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('가림 영역 1개')).toBeInTheDocument();
    expect(SOURCE_IMAGE.privateSourceImageUrl).toBe(
      '/mock-solutions/ebsi/4000.png'
    );
  });

  it('[경계] pointercancel은 진행 중 편집을 이전 영역으로 되돌린다', () => {
    render(
      <PublicNoteRedactionEditor
        sourceImage={SOURCE_IMAGE}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const canvas = loadSourceImage();

    fireEvent.pointerDown(canvas, {
      pointerId: 3,
      pointerType: 'touch',
      button: 0,
      clientX: 39,
      clientY: 33.696,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 3,
      pointerType: 'touch',
      buttons: 1,
      clientX: 195,
      clientY: 168.48,
    });
    fireEvent.pointerCancel(canvas, {
      pointerId: 3,
      pointerType: 'touch',
    });

    expect(screen.getByText('가림 영역 0개')).toBeInTheDocument();
  });
});

