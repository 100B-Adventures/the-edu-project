/**
 * 수업에서 배운 것(시안 note-view.html#new=1&from=lesson 의 .lessonadd): 종이 안의 노란 점선 칸.
 * 누름을 통과시켜 칸 위에서도 펜이 써진다. 선생님 이름은 상세 응답에 없어 싣지 않는다.
 */
export const NoteWriteLessonBoard = ({
  date,
  title,
  summary,
}: {
  /** '11/17 ' 꼴. 날짜를 모르면 빈 글자. */
  date: string;
  title: string;
  summary: string;
}) => (
  <aside
    data-testid="note-write-lesson-board"
    className="border-odok-lesson-line bg-odok-lesson-bg pointer-events-none absolute top-24 right-[8%] left-[8%] z-10 rounded-xl border border-dashed px-4 py-3 font-serif text-base leading-[1.8]"
  >
    <small className="text-odok-lesson-label block font-sans text-[0.78125rem] font-extrabold">
      {date}수업에서 배운 것 · 내 개념노트에 반영됨
    </small>
    <p className="text-text-main">{title}</p>
    <p className="text-text-main whitespace-pre-line">{summary}</p>
  </aside>
);
