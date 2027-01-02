/** 선생님 수업 목록은 (수업, 학생)마다 한 줄이다. 수업 수는 수업 번호로 센다. */
export const countRooms = (rows: readonly { id: number }[]) =>
  new Set(rows.map((row) => row.id)).size;

/** 수업 하나의 학생 수. 이름이 비거나 겹칠 수 있어 학생 번호로 센다. */
export const countStudents = (
  rows: readonly { id: number; studentId: number | null }[],
  roomId: number
) =>
  new Set(
    rows
      .filter((row) => row.id === roomId && row.studentId !== null)
      .map((row) => row.studentId)
  ).size;
