import Image from 'next/image';
import { useRouter } from 'next/navigation';

import { InvitationInfoDTO } from '@/entities/study-room';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { Button } from '@/shared/components/ui';
import { PUBLIC } from '@/shared/constants';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { cn } from '@/shared/lib/utils';

import { useAcceptInvitation } from '../hooks';

export const InviteLetter = ({
  onOpenLoginModal,
  onOpenExitModal,
  data,
  isLoading,
  token,
}: {
  onOpenLoginModal: () => void;
  onOpenExitModal: () => void;
  data: InvitationInfoDTO | undefined;
  isLoading: boolean;
  token: string;
}) => {
  const { member } = useAuth();
  const router = useRouter();
  const { acceptInvitation } = useAcceptInvitation();

  const handleAccept = () => {
    if (member) {
      // 참여하기 로직 추가 예정
      if (member.role === 'ROLE_STUDENT') {
        acceptInvitation(token ?? '');
      } else if (member.role === 'ROLE_MEMBER') {
        // 프로필을 아직 안 만든 사람: 만들면서 token 을 이어받아 수락한다.
        router.push(`/select-role?token=${encodeURIComponent(token)}`);
      } else {
        router.push(PUBLIC.CORE.INVITE.ERROR('ROLE_NOT_MATCH'));
      }
    } else {
      onOpenLoginModal();
    }
  };

  // 로그인한 사람에게는 1024 미만에서 하단 탭(높이 64)이 화면 아래를 차지한다. 단추 줄은 그 위에 둔다.
  const hasTabBar =
    member?.role === 'ROLE_STUDENT' ||
    member?.role === 'ROLE_TEACHER' ||
    member?.role === 'ROLE_PARENT';

  if (isLoading) {
    return null;
  }

  return (
    <>
      <div className="tablet:w-125 relative flex w-90 flex-col">
        <Image
          src="/invite/img_letter_mobile.png"
          alt="invite-letter"
          width={360}
          height={108}
          className="tablet:hidden w-full"
        />
        <Image
          src="/invite/img_letter_tablet.png"
          alt="invite-letter"
          width={500}
          height={600}
          className="tablet:block hidden w-full"
        />
        <div className="tablet:top-36 tablet:gap-7 absolute top-25 left-0 flex w-full flex-col gap-4">
          <div className="tablet:gap-4.5 flex w-full flex-col gap-3">
            <p className="font-label-heading tablet:font-body2-heading text-gray-12 w-full text-center">
              From. {withTeacherTitle(toPublicTeacherName(data?.teacherName))}
            </p>
            <p className="font-body2-heading tablet:font-headline2-heading text-gray-12 w-full text-center">
              {data?.studyRoomName} 초대장
            </p>
          </div>
          <div className="tablet:gap-2 flex w-full flex-col gap-1">
            <p className="font-label-normal tablet:font-body2-heading text-gray-12 w-full text-center">
              {data?.message.split('\n')[0]}
            </p>
            <p className="font-label-normal tablet:font-body2-heading text-gray-12 w-full text-center">
              {data?.message.split('\n')[1]}
            </p>
          </div>
          {/* tablet ~ desktop 버튼*/}
          <div className="tablet:flex mt-1 hidden w-full justify-center gap-2">
            <Button
              variant="outlined"
              className="font-label-normal h-8.75 rounded-sm px-9"
              size="xsmall"
              onClick={onOpenExitModal}
            >
              거절하기
            </Button>
            <Button
              variant="primary"
              className="font-label-normal h-8.75 rounded-sm px-9"
              size="xsmall"
              onClick={handleAccept}
            >
              참여하기
            </Button>
          </div>
        </div>
      </div>
      {/* mobile 버튼 */}
      <div
        className={cn(
          'bg-gray-white tablet:hidden fixed left-0 flex h-22 w-full gap-2 px-4.5 pt-2.5 pb-6',
          hasTabBar
            ? 'bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom))]'
            : 'bottom-0'
        )}
        data-testid="invite-mobile-actions"
      >
        <Button
          variant="outlined"
          className="font-body2-normal flex-1"
          onClick={onOpenExitModal}
        >
          거절하기
        </Button>
        <Button
          variant="primary"
          className="font-body2-normal flex-1"
          onClick={handleAccept}
        >
          참여하기
        </Button>
      </div>
    </>
  );
};
