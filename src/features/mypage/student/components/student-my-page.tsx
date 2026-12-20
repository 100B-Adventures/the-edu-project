'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import type { NotificationCategory } from '@/entities/notification';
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
import { ChevronRight, CreditCard, Pencil, Smartphone } from 'lucide-react';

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
          <Link href={`${PRIVATE.MYPAGE}?tab=profile`}>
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
