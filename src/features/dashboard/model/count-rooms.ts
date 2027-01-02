/** 선생님 수업 목록은 (수업, 학생)마다 한 줄이다. 수업 수는 수업 번호로 센다. */
export const countRooms = (rows: readonly { id: number }[]) =>
  new Set(rows.map((row) => row.id)).size;
