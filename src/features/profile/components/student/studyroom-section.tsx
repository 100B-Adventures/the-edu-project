import Image from 'next/image';
import Link from 'next/link';

import {
  FrontendStudentStudyRoomList,
  FrontendStudentStudyRoomListItem,
} from '@/entities/student';
import { StatusBadge } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';

const STATE_LABEL: Partial<
  Record<FrontendStudentStudyRoomListItem['state'], string>
> = {
  APPROVED: '참여중',
  TERMINATED: '졸업',
};

function StudyroomItem({ item }: { item: FrontendStudentStudyRoomListItem }) {
  return (
    <>
      <Image
        src={'/studyroom/room-art.jpg'}
        alt={'스터디룸 리스트 이미지'}
        width={100}
        height={100}
        className="h-14 w-14 rounded-xl object-cover"
      />
      <div className="flex-1">
        <h4 className="font-body2-normal">{item.name}</h4>
        <p className="font-caption-normal text-text-sub2 mt-1">
          수업노트 {item.teachingNoteCount}장<span aria-hidden> | </span>
          학생 {item.studentCount}명<span aria-hidden> | </span>
          질문 {item.qnaCount}개
        </p>
      </div>
      {STATE_LABEL[item.state] ? (
        <StatusBadge
          label={STATE_LABEL[item.state]!}
          variant={item.state === 'TERMINATED' ? 'default' : 'primary'}
        />
      ) : undefined}
    </>
  );
}

interface StudyroomSectionProps {
  data: FrontendStudentStudyRoomList;
  readonly?: boolean;
}

export default function StudyroomSection({
  data,
  readonly,
}: StudyroomSectionProps) {
  if (readonly) {
    return (
      <ul>
        {data.map((item) => (
          <li
            key={item.id}
            className="hover:bg-gray-1 flex items-center gap-3 p-2 hover:rounded-xl"
          >
            <StudyroomItem item={item} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      {data.map((item) => (
        <Link
          key={item.id}
          href={PRIVATE.ROOM.DETAIL(item.id)}
          className="hover:bg-gray-1 flex items-center gap-3 p-2 hover:rounded-xl"
        >
          <StudyroomItem item={item} />
        </Link>
      ))}
    </>
  );
}
