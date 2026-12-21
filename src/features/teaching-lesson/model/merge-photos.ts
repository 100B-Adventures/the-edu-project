/** 본문에 박힌 판서 사진 뒤에, 따로 붙은 판서 사진(/boards)을 같은 주소 없이 이어 붙인다. */
export const mergePhotos = (
  embedded: string[],
  boards: string[] | undefined
): string[] => [
  ...embedded,
  ...(boards ?? []).filter((url) => !embedded.includes(url)),
];
