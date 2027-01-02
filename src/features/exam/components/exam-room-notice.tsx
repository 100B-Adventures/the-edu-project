import { Button as UnstyledButton } from '@/shared/components/ui/button';

type ExamRoomNoticeProps = {
  /** 수업 목록. 아직 못 받았으면 undefined. */
  allRooms: { id: number; enrollmentStatus?: string | null }[] | undefined;
  /** 종료한 수업을 뺀, 고를 수 있는 수업 수. */
  openCount: number;
  /** 주소로 받았거나 골랐던 수업. */
  wantedId: number | undefined;
  selectedId: number | undefined;
  initialId: number | undefined;
  isError: boolean;
  onRetry: () => void;
};

const noticeText = ({
  allRooms,
  openCount,
  wantedId,
  selectedId,
  initialId,
  isError,
}: Omit<ExamRoomNoticeProps, 'onRetry'>) => {
  if (!allRooms) {
    return isError
      ? '수업 목록을 불러오지 못했어요'
      : '수업을 불러오는 중이에요';
  }
  if (allRooms.length === 0) return '아직 수업이 없어요';
  if (openCount === 0)
    return '모든 수업이 종료됐어요. 스터디룸을 다시 시작하면 낼 수 있어요';
  if (selectedId !== undefined) {
    return selectedId === initialId
      ? '이 수업에서 열어 미리 골라졌습니다'
      : null;
  }
  if (wantedId === undefined) return null;
  return allRooms.some((room) => room.id === wantedId)
    ? '종료한 수업이라 시험을 낼 수 없어요. 다른 수업을 골라 주세요'
    : '내 수업 목록에 없는 수업이에요. 수업을 골라 주세요';
};

/** 수업 고르기 아래 글. 왜 골라졌는지, 왜 못 고르는지를 아는 만큼만 말한다. */
export const ExamRoomNotice = ({ onRetry, ...state }: ExamRoomNoticeProps) => {
  const text = noticeText(state);
  if (!text) return null;

  return (
    <div
      className="text-gray-8 text-ui-choice mt-2 leading-5"
      role="status"
    >
      <p>{text}</p>
      {!state.allRooms && state.isError && (
        <UnstyledButton
          variant="unstyled"
          size="none"
          type="button"
          className="text-orange-11 mt-1 min-h-11 cursor-pointer font-extrabold underline"
          onClick={onRetry}
        >
          수업 다시 불러오기
        </UnstyledButton>
      )}
    </div>
  );
};
