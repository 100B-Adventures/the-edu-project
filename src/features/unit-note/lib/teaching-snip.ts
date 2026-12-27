import { serializeInkDocument } from '@/shared/components/drawing';

/**
 * 선생님 자료를 담은 쪽. 학생이 만든 것이 아니라서 빈 필기 문서를 함께 보낸다:
 * 서버는 내용 없는 판으로 읽어 EXP 를 주지 않고, 첫 노트 +50 자리도 쓰지 않는다(PRD FR-52).
 */
export const teachingSnipPage = (mediaId: string) => ({
  source: 'UPLOAD' as const,
  mediaId,
  cover: false,
  handwriting: serializeInkDocument({
    text: '',
    strokes: [],
    photos: [],
    paper: { w: 1200, h: 800 },
  }),
});

export const teachingSnipFile = async (
  title: string,
  summary: string
): Promise<File> => {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 800;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('판서 조각을 만들 수 없어요.');
  context.fillStyle = '#fffdf9';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#f26a2e';
  context.lineWidth = 12;
  context.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  context.fillStyle = '#1f2328';
  context.font = '700 52px sans-serif';
  context.fillText(title, 80, 120);
  context.font = '36px sans-serif';
  Array.from({ length: Math.ceil(summary.length / 26) }, (_, index) =>
    summary.slice(index * 26, (index + 1) * 26)
  ).forEach((line, index) => context.fillText(line, 80, 220 + index * 58));
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (value) =>
        value
          ? resolve(value)
          : reject(new Error('판서 조각 저장에 실패했어요.')),
      'image/png'
    )
  );
  return new File([blob], `${title}-판서-조각.png`, { type: 'image/png' });
};
