import { describe, expect, it } from 'vitest';

import { uniqueRooms } from './count-rooms';

describe('수업마다 한 번', () => {
  it('처음 나온 순서로, 수업마다 처음 줄을 남긴다', () => {
    const rows = [
      { id: 2, studentId: 11 },
      { id: 1, studentId: 12 },
      { id: 2, studentId: 13 },
    ];

    expect(uniqueRooms(rows)).toEqual([rows[0], rows[1]]);
  });
});
