import { type LetterView, TeacherLetterCard } from './teacher-letter-card';

/**
 * 회고 카드의 날짜에 못 들어간 선생님 편지를 모아 보인다(회고가 없는 날에 온 편지가 사라지지 않게).
 * 남은 편지가 없으면 칸을 그리지 않는다. 안 읽은 수도 이 칸에 있는 편지만 센다.
 */
export const TeacherLettersSection = ({
  letters,
  onOpen,
}: {
  letters: LetterView[];
  onOpen: (id: number) => void;
}) => {
  if (letters.length === 0) return null;
  const unread = letters.filter((letter) => letter.unread).length;
  return (
    <section
      aria-label="선생님 편지"
      data-testid="teacher-letters"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="font-body1-heading text-text-main">
        선생님 편지
        {unread > 0 && (
          <span
            data-testid="teacher-letters-unread"
            className="bg-orange-10 font-caption-heading ml-2 inline-flex min-w-6 items-center justify-center rounded-full px-2 text-white"
          >
            {unread}
          </span>
        )}
      </h2>
      <ul className="gap-content-gap flex flex-col">
        {letters.map((letter) => (
          <li key={letter.id}>
            <TeacherLetterCard
              letter={letter}
              onOpen={onOpen}
            />
          </li>
        ))}
      </ul>
    </section>
  );
};
