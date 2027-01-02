import type { NotificationItem } from '@/entities/notification';
import {
  Bell,
  CircleCheck,
  FileText,
  Heart,
  Lock,
  Pencil,
  School,
  Users,
} from 'lucide-react';

/**
 * 시안 noti 의 아이콘은 다섯 가지(수업 초대·핀·자리 없음·학생 수락·풀이 냄)다.
 * 앱의 알림 종류는 그중 가장 가까운 것으로 묶는다. 시안에 없는 응원·해결은 전 모양을 지키고,
 * 어디에도 가깝지 않은 서비스 알림만 종으로 둔다.
 */
const iconFor = ({ category, categoryKorean, message }: NotificationItem) => {
  const kind = categoryKorean ?? '';
  if (kind.includes('응원')) return Heart;
  if (/거둠|거뒀|해결/.test(kind)) return CircleCheck;
  switch (category) {
    case 'PIN_ADDED':
    case 'SOLUTION_COMMENT':
    case 'COMMUNITY_COMMENT':
    case 'QNA':
      return Pencil;
    case 'TEACHING_NOTE':
    case 'HOMEWORK':
    case 'TODAY_TASK':
      return FileText;
    case 'INQUIRY':
    case 'LESSON_REQUEST':
    case 'TUTORIAL_DONE':
      return Users;
    case 'STUDY_ROOM':
      break;
    default:
      return Bell;
  }
  // 스터디룸 종류에는 선생님 메시지·공지·베스트도 섞여 온다.
  if (kind === '선생님 메시지') return Pencil;
  if (kind === '공지' || kind === '베스트') return Bell;
  // 초대·수락·자리 없음은 종류가 같아 글로 가른다. [학생 이름]처럼 대괄호 안은 보지 않는다.
  const text = (typeof message === 'string' ? message : '').replace(
    /\[[^\]]*\]/g,
    ''
  );
  if (/^\s*자리가 (없|꽉)/.test(text)) return Lock;
  if (/학생이 수락했|승인되었|참여했/.test(text)) return Users;
  return School;
};

export const NotificationKindIcon = ({ item }: { item: NotificationItem }) => {
  const Icon = iconFor(item);
  return (
    <Icon
      size={20}
      aria-hidden
    />
  );
};
