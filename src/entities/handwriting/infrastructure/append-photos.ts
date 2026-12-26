/** 종이에 얹을 사진들과, 사진을 다 담는 종이 높이. 좌표는 종이 폭에 대한 비율이다(exportInkToBlob). */
export const appendPhotosToPaper = async (
  files: File[],
  paper: { w: number; h: number },
  hasStrokes: boolean
) => {
  // 획이 없으면 빈 종이를 위에 남기지 않고 사진부터 시작한다.
  let bottom = hasStrokes ? paper.h : 0;
  const images = [];
  for (const file of files) {
    const image = await createImageBitmap(file);
    const ar = image.height / image.width;
    images.push({ image, x: 0, y: bottom / paper.w, w: 1, ar });
    bottom += Math.round(paper.w * ar);
  }
  return { images, paper: { w: paper.w, h: Math.max(bottom, 1) } };
};
