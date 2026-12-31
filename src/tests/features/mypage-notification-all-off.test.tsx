import {
  type NotificationSetting,
  applySettingChange,
  isNotificationOn,
} from '@/entities/notification';
import { describe, expect, it } from 'vitest';

const ALL_OFF: NotificationSetting[] = [
  { category: 'ALL', label: '전체', enabled: false },
  { category: 'PIN_ADDED', label: '핀', enabled: false },
  { category: 'TEACHING_NOTE', label: '수업노트', enabled: true },
];

const on = (settings: NotificationSetting[]) =>
  settings.filter((item) => item.enabled).map((item) => item.category);

describe('전체 알림이 꺼진 회원의 종류 스위치', () => {
  it('저장된 종류가 켜짐이어도 꺼짐이다', () => {
    expect(isNotificationOn(ALL_OFF, 'TEACHING_NOTE')).toBe(false);
  });

  it('하나를 켜면 저장 직후 화면에 전체와 그 하나만 켜진다', () => {
    expect(on(applySettingChange(ALL_OFF, 'PIN_ADDED', true))).toEqual([
      'ALL',
      'PIN_ADDED',
    ]);
  });

  it('전체를 켤 때는 다른 종류를 건드리지 않는다', () => {
    expect(on(applySettingChange(ALL_OFF, 'ALL', true))).toEqual([
      'ALL',
      'TEACHING_NOTE',
    ]);
  });
});
