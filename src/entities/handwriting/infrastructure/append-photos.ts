import {
  INK_PNG_MAX_BYTES,
  InkTooLargeError,
} from '@/shared/components/drawing/utils/export-image';
import { withTimeout } from '@/shared/lib/with-timeout';

/** 그림 가로(px). 처음 값이 상한(4.5MB)을 넘으면 다음 값으로 줄인다. */
const WIDTHS = [728, 640, 560];
/** 색을 이 간격으로 뭉쳐 촬영 잡음을 지운다. 그대로 두면 실제 크기 사진 6장의 PNG 가 7MB 를 넘는다. */
const COLOR_STEP = 24;

const contextOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('캔버스를 초기화할 수 없습니다.');
  return { canvas, ctx };
};

const shrinkPhoto = async (file: File, width: number) => {
  const bitmap = await createImageBitmap(file, {
    resizeWidth: width,
    resizeQuality: 'high',
  });
  try {
    // resizeWidth 를 무시하는 브라우저는 원본 크기를 돌려준다. 목표 크기를 직접 줘야 잘리지 않는다.
    const height = Math.round((width * bitmap.height) / bitmap.width);
    const { canvas, ctx } = contextOf(width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      for (let c = i; c < i + 3; c += 1) {
        pixels.data[c] = Math.round(pixels.data[c]! / COLOR_STEP) * COLOR_STEP;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
};

const compose = async (ink: Blob | null, files: File[], width: number) => {
  // 한 장씩 줄인다. 큰 사진 여러 장을 한꺼번에 풀면 휴대폰 메모리가 모자란다.
  const photos = [];
  for (const file of files) photos.push(await shrinkPhoto(file, width));
  const inkBitmap = ink ? await createImageBitmap(ink) : null;
  const inkHeight = inkBitmap
    ? Math.round((width * inkBitmap.height) / inkBitmap.width)
    : 0;
  const height = photos.reduce((sum, photo) => sum + photo.height, inkHeight);
  const { canvas, ctx } = contextOf(width, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  if (inkBitmap) {
    ctx.drawImage(inkBitmap, 0, 0, width, inkHeight);
    inkBitmap.close();
  }
  let top = inkHeight;
  // 사진은 줄인 크기 그대로 옮긴다. 다시 늘이거나 줄이면 색이 도로 섞여 용량이 커진다.
  for (const photo of photos) {
    ctx.drawImage(photo, 0, top);
    top += photo.height;
  }
  return withTimeout(
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error('드로잉 이미지를 생성하지 못했습니다.')),
        'image/png'
      )
    ),
    15_000,
    '드로잉 이미지를 만드는 데 너무 오래 걸려요. 다시 눌러 주세요.'
  );
};

/** 필기 그림(없으면 null) 아래에 종이 노트 사진을 모두 이어 붙인 PNG 한 장. 한 장도 빼지 않는다. */
export const appendPhotosToInk = async (ink: Blob | null, files: File[]) => {
  for (const width of WIDTHS) {
    const png = await compose(ink, files, width);
    if (png.size <= INK_PNG_MAX_BYTES) return png;
  }
  throw new InkTooLargeError();
};
