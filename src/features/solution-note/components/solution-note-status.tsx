import { Check } from 'lucide-react';

import { SolutionPinHeaderChip } from '../pins/solution-pin-controls';
import type { SolutionPins } from '../pins/use-solution-pins';

const formatSubmittedDay = (iso: string | undefined) => {
  if (!iso) return '';
  // 서버와 브라우저의 시간대가 달라도 같은 글자가 나오게 한국 시간으로 고정한다(수화 불일치 #418 방지).
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('month')}/${pick('day')}`;
};

/** 시안 A11 머리 칩 "걸린 시간 12:30". 서버가 준 풀이 시간(초)을 분:초로 보인다. */
const formatElapsed = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

/** 풀이노트 머리줄 상태: 제출함 · 걸린 시간 · (1023 이하) 핀 칩. */
export const SolutionNoteStatus = ({
  submittedIso,
  elapsedSeconds,
  pins,
}: {
  submittedIso: string | undefined;
  elapsedSeconds: number;
  pins: SolutionPins;
}) => {
  const day = formatSubmittedDay(submittedIso);
  return (
    <div className="gap-inline-gap max-shell:contents shell:order-4 flex items-center">
      <span
        data-testid="note-submitted-at"
        // 1023 이하 두 줄(정의서 day.solnote 53): 첫 줄 뒤로·제목·제출함·포인트
        className="bg-system-success-alt text-system-success-text rounded-pill font-body2-heading max-shell:order-2 max-shell:font-caption-heading max-shell:px-2 shell:max-odok-wide:group-data-[full=false]/shell:px-2 inline-flex items-center gap-1 px-3 py-1.5 whitespace-nowrap"
      >
        <Check
          size={16}
          aria-hidden="true"
        />
        제출함
        {day && ` · ${day}`}
      </span>
      {elapsedSeconds > 0 && (
        <span
          data-testid="note-elapsed-chip"
          // 둘째 줄: 걸린 시간·집중·보기 전환
          className="bg-gray-1 text-text-sub1 rounded-pill font-body2-heading max-shell:order-4 max-shell:font-caption-heading max-shell:px-2 shell:max-odok-wide:group-data-[full=false]/shell:px-2 px-3 py-1.5 whitespace-nowrap"
        >
          걸린 시간 {formatElapsed(elapsedSeconds)}
        </span>
      )}
      <SolutionPinHeaderChip state={pins} />
    </div>
  );
};
