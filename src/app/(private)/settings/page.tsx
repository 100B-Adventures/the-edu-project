import { AiConsentSettings } from '@/features/concept-note-comment';
import AccountSettings from '@/features/settings/components/account-settings';
import AppInfo from '@/features/settings/components/app-info';
import NotificationSettings from '@/features/settings/components/notification-settings';
import { PageLayout } from '@/layout';

export default function SettingsPage() {
  return (
    // DESIGN.md §4.2: 학생 대시보드 = 표준 셸(max-w-shell, 1200px). content(1100px)는 오적용이었다.
    <div className="max-w-shell mx-auto w-full">
      <PageLayout width="fluid">
        <PageLayout.Content className="gap-block-gap">
          {/* 알림 설정 */}
          <NotificationSettings />
          {/* 노트를 AI 에 보내는 것에 대한 동의(학생) */}
          <AiConsentSettings />
          {/* 계정 설정 - 탈퇴 */}
          <AccountSettings />
          {/* 배포물 식별 정보 */}
          <AppInfo />
        </PageLayout.Content>
      </PageLayout>
    </div>
  );
}
