'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  type NotificationCategory,
  isNotificationOn,
} from '@/entities/notification';
import { AlimtalkConsentRow } from '@/features/alimtalk-consent/components/alimtalk-consent-row';
import { CourseOrderReceiptPanel } from '@/features/mypage/account-finance';
import {
  useStudentBasicInfo,
  useUpdateStudentBasicInfo,
} from '@/features/mypage/common/hooks/student/use-basic-info';
import {
  useNotificationSettings,
  useUpdateNotificationSetting,
} from '@/features/settings/hooks/use-notification';
import { tutorialRepository } from '@/features/tutorial/api/tutorial.repository';
import { TUTORIAL_KEY } from '@/features/tutorial/hooks/use-tutorial';
import { PageLayout } from '@/layout';
import {
  Button,
  Card,
  EmptyState,
  ProfileAvatar,
} from '@/shared/components/ui';
import { Toggle } from '@/shared/components/ui/toggle';
import { PRIVATE } from '@/shared/constants';
import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  CreditCard,
  MessageSquare,
  Pencil,
  Route,
  Smartphone,
} from 'lucide-react';

import { RowIcon } from './row-icon';
import { StudentAccountExit } from './student-account-exit';
import { StudentGuardianConnection } from './student-guardian-connection';
import { StudentOwnedProducts } from './student-owned-products';
import { StudentPointBalance } from './student-point-balance';
import { StudentSchoolGradeRow } from './student-school-grade-row';

const NOTIFICATION_ROWS: Array<{
  category: NotificationCategory;
  label: string;
  description: string;
}> = [
  {
    category: 'PIN_ADDED',
    label: '선생님 핀',
    description: '선생님이 내 노트에 핀을 남기면 알려드려요.',
  },
  {
    category: 'TODAY_TASK',
    label: '오늘 할 일',
    description: '오늘 해야 할 학습이 남아 있으면 알려드려요.',
  },
  {
    category: 'COMMUNITY_COMMENT',
    label: '커뮤니티 댓글',
    description: '내 공개 노트에 새 댓글이 달리면 알려드려요.',
  },
];

/** A181: 시안은 '그만하기' 뒤 마이페이지에서 다시 한다고 안내하지만 버튼이 없었다. */
export const TutorialRestartRow = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
  const restart = async () => {
    setState('busy');
    try {
      await tutorialRepository.restart();
      await queryClient.invalidateQueries({ queryKey: TUTORIAL_KEY });
      router.push(PRIVATE.DASHBOARD.STUDENT);
    } catch {
      setState('error');
    }
  };
  return (
    <div className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3">
      <RowIcon icon={Route} />
      <span className="min-w-0 flex-1">
        <b className="text-gray-12 block text-sm">튜토리얼 다시 하기</b>
        <small
          className={`text-ui-choice block ${state === 'error' ? 'text-system-warning' : 'text-gray-8'}`}
          role={state === 'error' ? 'alert' : undefined}
        >
          {state === 'error'
            ? '다시 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.'
            : '첫 한 바퀴 안내를 처음부터 다시 봐요.'}
        </small>
      </span>
      <Button
        variant="outlined"
        size="small"
        isLoading={state === 'busy'}
        onClick={() => void restart()}
        data-testid="tutorial-restart"
      >
        다시 하기
      </Button>
    </div>
  );
};

const StudentProfileSummary = () => {
  const basicInfo = useStudentBasicInfo();

  if (basicInfo.isLoading) {
    return <Card className="bg-surface-skeleton-alt min-h-45 animate-pulse" />;
  }

  if (basicInfo.isError || !basicInfo.data) {
    return (
      <Card>
        <EmptyState
          title="내 정보를 불러오지 못했어요"
          description="다른 학습 기록은 그대로예요. 내 정보만 다시 불러올 수 있어요."
          action={
            <Button
              variant="outlined"
              size="small"
              onClick={() => void basicInfo.refetch()}
            >
              내 정보 다시 불러오기
            </Button>
          }
        />
      </Card>
    );
  }

  const profile = basicInfo.data;

  return (
    <Card data-testid="student-profile-summary">
      <Card.Header className="mb-0 items-center">
        <div className="gap-content-gap flex min-w-0 items-center">
          <ProfileAvatar
            src={profile.profileImageUrl}
            alt={`${profile.name} 프로필`}
            size={56}
            className="size-14 shrink-0"
          />
          <div className="min-w-0">
            <Card.Title className="font-body1-heading truncate">
              {profile.name}
            </Card.Title>
            <p className="text-gray-9 font-caption-normal truncate">
              {profile.email}
            </p>
            {profile.learningGoal?.trim() && (
              <p className="text-gray-8 text-ui-choice mt-inline-gap-xs line-clamp-1">
                {profile.learningGoal}
              </p>
            )}
          </div>
        </div>
        <Button
          asChild
          variant="outlined"
          size="small"
        >
          <Link
            href={`${PRIVATE.MYPAGE}?tab=profile`}
            className="inline-flex items-center gap-1.5"
          >
            <Pencil
              size={14}
              aria-hidden="true"
            />
            고치기
          </Link>
        </Button>
      </Card.Header>
    </Card>
  );
};

/**
 * 시안 M27(3.25.2)의 행 목록: 아이콘 칸 · 제목 · 보조 글 · 오른쪽 chevron.
 * 내용이 큰 행(결제·영수증)은 시안 day.me 처럼 접힌 한 줄로 시작하고 머리 줄을 눌러 펼친다(주문 내역이 첫 화면을 채워 알림·공개 칸을 밀어내지 않게). 기능은 그대로 안에 둔다.
 */
const ExpandRow = ({
  icon,
  title,
  description,
  testId,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  testId: string;
  children: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="border-gray-3 border-t first:border-t-0"
      data-testid={testId}
    >
      <Button
        variant="unstyled"
        size="none"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="min-h-row-min gap-content-gap flex w-full items-center py-3 text-left"
      >
        <span
          aria-hidden
          className="text-gray-9 flex size-6 shrink-0 items-center justify-center"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <b className="text-gray-12 block text-sm">{title}</b>
          <small className="text-gray-8 text-ui-choice block">
            {description}
          </small>
        </span>
        <ChevronRight
          size={20}
          aria-hidden="true"
          className={`text-gray-8 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
        />
      </Button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  );
};

const AccountInformation = () => {
  const basicInfo = useStudentBasicInfo();

  return (
    <Card data-testid="student-account-information">
      <Card.Content>
        <div className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3 first:border-t-0">
          <span
            aria-hidden
            className="text-gray-9 flex size-6 shrink-0 items-center justify-center"
          >
            <Smartphone size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <b className="text-gray-12 block text-sm">로그인</b>
            <small className="text-gray-8 text-ui-choice block truncate">
              {basicInfo.data?.email ?? '로그인 정보를 불러오는 중이에요.'}
            </small>
          </span>
        </div>

        <StudentSchoolGradeRow />
        <ExpandRow
          testId="student-receipt-row"
          icon={<CreditCard size={20} />}
          title="결제·영수증"
          description="주문 내역과 환불 정책을 확인해요."
        >
          <CourseOrderReceiptPanel />
        </ExpandRow>
        <StudentGuardianConnection />
      </Card.Content>
    </Card>
  );
};

/**
 * 시안 day.me 에 없는 앱 줄(이용 중인 상품·포인트 잔액·튜토리얼 다시 하기·문의 내역).
 * 시안의 알림·공개 칸 위치를 밀지 않도록 공개 칸 아래 따로 둔다(off-prototype-additions 기록).
 */
const ExtraRows = () => {
  return (
    <Card data-testid="student-extra-rows">
      <Card.Content>
        <StudentOwnedProducts />
        <StudentPointBalance />
        <TutorialRestartRow />

        <Link
          href={`${PRIVATE.MYPAGE}?tab=inquiries`}
          className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3"
        >
          <RowIcon icon={MessageSquare} />
          <span className="min-w-0 flex-1">
            <b className="text-gray-12 block text-sm">문의 내역</b>
            <small className="text-gray-8 text-ui-choice block">
              접수한 문의와 답변을 확인해요.
            </small>
          </span>
          <ChevronRight
            size={20}
            aria-hidden="true"
            className="text-gray-8 shrink-0"
          />
        </Link>
      </Card.Content>
    </Card>
  );
};

const NotificationSettings = () => {
  const notificationSettings = useNotificationSettings();
  const updateNotification = useUpdateNotificationSetting();
  return (
    <Card data-testid="student-notification-settings">
      <Card.Header>
        <Card.Title>알림</Card.Title>
      </Card.Header>
      <Card.Content>
        <div className="border-gray-3 border-b">
          <AlimtalkConsentRow role="ROLE_STUDENT" />
        </div>
        {notificationSettings.isError ? (
          <div className="border-system-warning bg-system-warning-alt rounded-row p-card-pad my-2 border">
            <p className="text-system-warning-text text-sm font-bold">
              알림 설정을 불러오지 못했어요.
            </p>
            <Button
              variant="outlined"
              size="xsmall"
              className="mt-content-gap"
              onClick={() => void notificationSettings.refetch()}
            >
              알림 설정 다시 불러오기
            </Button>
          </div>
        ) : (
          NOTIFICATION_ROWS.map((row) => (
            <SettingRow
              key={row.category}
              look="ink"
              label={row.label}
              description={row.description}
              checked={isNotificationOn(
                notificationSettings.data,
                row.category
              )}
              // 전체가 꺼진 상태의 두 요청이 겹치면 뒤 요청이 앞에서 켠 것을 끄므로 저장 중엔 모두 잠근다.
              disabled={
                notificationSettings.isLoading || updateNotification.isPending
              }
              onCheckedChange={(checked) =>
                updateNotification.mutate({
                  category: row.category,
                  enabled: checked,
                })
              }
            />
          ))
        )}
      </Card.Content>
    </Card>
  );
};

const PublicSettings = () => {
  const basicInfo = useStudentBasicInfo();
  const updateBasicInfo = useUpdateStudentBasicInfo();

  return (
    <Card data-testid="student-public-settings">
      <Card.Header>
        <Card.Title>공개</Card.Title>
      </Card.Header>
      <Card.Content>
        {basicInfo.isLoading ? (
          <div className="bg-surface-skeleton-alt h-row-min rounded-row animate-pulse" />
        ) : basicInfo.isError || !basicInfo.data ? (
          <InlineRetry
            message="공개 설정을 불러오지 못했어요."
            onRetry={() => void basicInfo.refetch()}
          />
        ) : (
          <SettingRow
            look="ink"
            label="내 프로필 공개"
            description="친구가 내 프로필을 볼 수 있어요."
            checked={basicInfo.data.isProfilePublic}
            disabled={updateBasicInfo.isPending}
            onCheckedChange={(checked) =>
              updateBasicInfo.mutate({
                name: basicInfo.data.name,
                isProfilePublic: checked,
                learningGoal: basicInfo.data.learningGoal ?? '',
              })
            }
          />
        )}
      </Card.Content>
    </Card>
  );
};

const SettingRow = ({
  look,
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  look?: 'default' | 'ink';
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <div className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3 first:border-t-0">
    <span className="min-w-0 flex-1">
      <b className="text-gray-12 block text-sm">{label}</b>
      <small className="text-gray-8 text-ui-choice block">{description}</small>
    </span>
    <label className="min-h-touch-min min-w-touch-min flex shrink-0 items-center justify-end">
      <span className="sr-only">{label}</span>
      <Toggle
        look={look}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-label={`${label} ${checked ? '켜짐' : '꺼짐'}`}
      />
    </label>
  </div>
);

const InlineRetry = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => (
  <div className="border-system-warning bg-system-warning-alt rounded-row p-card-pad border text-center">
    <p className="text-system-warning-text text-sm font-bold">{message}</p>
    <Button
      variant="outlined"
      size="xsmall"
      className="mt-content-gap"
      onClick={onRetry}
    >
      다시 시도
    </Button>
  </div>
);

export const StudentMyPage = () => (
  <div className="bg-system-background min-h-screen w-full">
    <PageLayout
      width="content"
      className="gap-section-gap flex flex-col"
      data-testid="student-my-page"
    >
      <StudentProfileSummary />
      <AccountInformation />
      <NotificationSettings />
      <PublicSettings />
      <ExtraRows />
      <StudentAccountExit />
    </PageLayout>
  </div>
);
