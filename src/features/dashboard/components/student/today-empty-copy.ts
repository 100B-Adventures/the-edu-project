/** FDD TD8: 오늘 비었을 때 문구·버튼(시안 today.html #emT·#emB). 트랙마다 다르다. */
export type TodayEmptyCopy = {
  title: string;
  body: string;
  action: 'goal' | 'review';
  actionLabel: string;
};

export const todayEmptyCopy = (
  track: 'FREE' | 'ONE' | 'PAID' | undefined
): TodayEmptyCopy => {
  const title = '오늘은 받은 것도 할 일도 없어요';
  if (track === 'FREE')
    return {
      title,
      body: '이번 주 목표를 하나 정하면 할 일이 생겨요',
      action: 'goal',
      actionLabel: '이번 주 목표 정하기',
    };
  if (track === 'ONE')
    return {
      title,
      body: '수업 뒤에 김쌤이 할 일을 올려요',
      action: 'review',
      actionLabel: 'N회독에서 하나 풀기',
    };
  return {
    title,
    body: '오늘 할 일은 아침 7시에 열려요',
    action: 'review',
    actionLabel: 'N회독에서 하나 풀기',
  };
};
