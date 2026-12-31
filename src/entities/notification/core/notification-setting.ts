import type {
  NotificationCategory,
  NotificationSetting,
} from '@/entities/notification/types';

/** '전체 알림'(ALL)이 꺼져 있으면 종류가 켜져 있어도 받지 못한다. 스위치는 실제로 받는지를 보인다. */
export const isNotificationOn = (
  settings: NotificationSetting[] | undefined,
  category: NotificationCategory
): boolean => {
  if (settings?.find((item) => item.category === 'ALL')?.enabled === false) {
    return false;
  }
  return settings?.find((item) => item.category === category)?.enabled ?? false;
};

/**
 * 저장 요청 직후 서버가 만들 상태(NotificationSettingService.updateSetting 과 같은 규칙).
 * ALL 이 꺼진 채 종류 하나를 켜면 ALL 이 켜지고 나머지는 꺼진다.
 */
export const applySettingChange = (
  settings: NotificationSetting[],
  category: NotificationCategory,
  enabled: boolean
): NotificationSetting[] => {
  const turnsOnFromAllOff =
    enabled &&
    category !== 'ALL' &&
    settings.some((item) => item.category === 'ALL' && !item.enabled);

  return settings.map((item) => {
    if (item.category === category) return { ...item, enabled };
    if (!turnsOnFromAllOff) return item;
    return { ...item, enabled: item.category === 'ALL' };
  });
};
