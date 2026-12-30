import { BookOpenCheck } from 'lucide-react';

/** AI 질문 창 맨 아래 '정답 해설 보기' 줄. 값 표시가 없는 곳(해설이 무료인 화면)은 costLabel 을 주지 않는다. */
export const CoachSolutionButton = ({
  costLabel,
  viewed = false,
  disabled,
  onClick,
}: {
  costLabel?: string;
  viewed?: boolean;
  disabled: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="text-gray-7 hover:bg-gray-1 flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40"
  >
    <BookOpenCheck size={16} />
    {viewed
      ? '해설을 확인했어요'
      : `정답 해설 보기${costLabel ? ` (${costLabel})` : ''}`}
  </button>
);
