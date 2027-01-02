import type { NotificationItem } from '@/entities/notification';
import { Bell, FileText, Lock, Pencil, School, Users } from 'lucide-react';

/**
 * 시안 noti 의 아이콘은 다섯 가지(수업 초대·핀·자리 없음·학생 수락·풀이 냄)다.
 * 앱의 알림 종류는 그중 가장 가까운 것으로 묶고, 어디에도 가깝지 않은 서비스 알림만 종으로 둔다.
 */
const iconFor = ({ category, categoryKorean, message }: NotificationItem) => {
  // 무슨 일이 있었는지는 글이 말한다. 종류 이름('스터디룸 초대')은 수락·자리 없음에도 같이 붙는다.
  const text = typeof message === 'string' ? message : '';
  if (/자리가 (없|꽉)|연결하지 못/.test(text)) return Lock;
  if (/수락/.test(text)) return Users;
  if (/초대/.test(text)) return School;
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
    case 'STUDY_ROOM':
      return School;
    case 'INQUIRY':
    case 'LESSON_REQUEST':
    case 'TUTORIAL_DONE':
      return Users;
    default:
      break;
  }
  if (/핀|질문|답변|댓글|한마디|메시지|응원/.test(categoryKorean ?? ''))
    return Pencil;
  if (/노트|과제|할 일/.test(categoryKorean ?? '')) return FileText;
  return Bell;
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
