import type {
  ImagePixelPoint,
  ImagePixelSize,
  PixelRedactionRect,
} from './redaction.types';

export type CanvasClientBounds = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

export const clientPointToImagePixel = (
  clientPoint: ImagePixelPoint,
  bounds: CanvasClientBounds,
  imageSize: ImagePixelSize
): ImagePixelPoint => {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: clamp(
      ((clientPoint.x - bounds.left) / bounds.width) * imageSize.width,
      0,
      imageSize.width
    ),
    y: clamp(
      ((clientPoint.y - bounds.top) / bounds.height) * imageSize.height,
      0,
      imageSize.height
    ),
  };
};

export const createPixelRect = (
  id: string,
  start: ImagePixelPoint,
  end: ImagePixelPoint,
  imageSize: ImagePixelSize
): PixelRedactionRect | null => {
  if (start.x === end.x || start.y === end.y) {
    return null;
  }

  const left = clamp(Math.floor(Math.min(start.x, end.x)), 0, imageSize.width);
  const top = clamp(Math.floor(Math.min(start.y, end.y)), 0, imageSize.height);
  const right = clamp(
    Math.ceil(Math.max(start.x, end.x)),
    0,
    imageSize.width
  );
  const bottom = clamp(
    Math.ceil(Math.max(start.y, end.y)),
    0,
    imageSize.height
  );

  if (right <= left || bottom <= top) {
    return null;
  }

  return {
    id,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
};

export const movePixelRect = (
  rectangle: PixelRedactionRect,
  nextOrigin: ImagePixelPoint,
  imageSize: ImagePixelSize
): PixelRedactionRect => ({
  ...rectangle,
  x: clamp(
    Math.round(nextOrigin.x),
    0,
    Math.max(0, imageSize.width - rectangle.width)
  ),
  y: clamp(
    Math.round(nextOrigin.y),
    0,
    Math.max(0, imageSize.height - rectangle.height)
  ),
});

export const isPointInsideRect = (
  point: ImagePixelPoint,
  rectangle: PixelRedactionRect
) =>
  point.x >= rectangle.x &&
  point.x <= rectangle.x + rectangle.width &&
  point.y >= rectangle.y &&
  point.y <= rectangle.y + rectangle.height;

export const findTopmostRectangle = (
  rectangles: PixelRedactionRect[],
  point: ImagePixelPoint
) => [...rectangles].reverse().find((rectangle) => isPointInsideRect(point, rectangle));

export const clampPixelRect = (
  rectangle: PixelRedactionRect,
  imageSize: ImagePixelSize
): PixelRedactionRect | null => {
  const start = {
    x: clamp(rectangle.x, 0, imageSize.width),
    y: clamp(rectangle.y, 0, imageSize.height),
  };
  const end = {
    x: clamp(rectangle.x + rectangle.width, 0, imageSize.width),
    y: clamp(rectangle.y + rectangle.height, 0, imageSize.height),
  };

  return createPixelRect(rectangle.id, start, end, imageSize);
};

