import { describe, expect, test } from 'vitest';

import { mergePhotos } from './merge-photos';

describe('수업 화면 판서 장수 = 본문 사진 + 따로 붙은 판서(FQA2 후보 2)', () => {
  test('본문 사진이 없고 따로 붙은 판서 3장이면 3장으로 센다', () => {
    expect(mergePhotos([], ['a', 'b', 'c'])).toHaveLength(3);
  });

  test('본문 사진 1장 + 따로 붙은 2장(1장은 같은 주소)이면 2장이다', () => {
    expect(mergePhotos(['a'], ['a', 'b'])).toEqual(['a', 'b']);
  });

  test('따로 붙은 판서를 못 읽었으면 본문 사진만 센다', () => {
    expect(mergePhotos(['a'], undefined)).toEqual(['a']);
    expect(mergePhotos([], undefined)).toEqual([]);
  });
});
