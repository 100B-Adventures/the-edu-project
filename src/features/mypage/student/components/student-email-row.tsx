import { copyText } from '@/features/teacher-invite/lib/copy-text';
import { Button } from '@/shared/components/ui';
import { User } from 'lucide-react';

/** 이메일 줄(시안 3.1.12 me.html Y1). 선생님이 이메일로 초대할 때 알려 줄 주소다. */
export const StudentEmailRow = ({ email }: { email: string }) => (
  <div
    className="border-gray-3 mt-block-gap pt-block-gap border-t"
    data-testid="student-email-row"
  >
    <div className="min-h-row-min gap-card-pad-mobile flex items-center">
      <User
        size={24}
        aria-hidden="true"
        className="text-gray-9 shrink-0"
      />
      <span className="min-w-0 flex-1">
        <b className="text-gray-12 block text-base">이메일</b>
        <small
          className="text-gray-8 block text-sm break-all select-all"
          data-clarity-mask="true"
        >
          {email}
        </small>
      </span>
      <Button
        variant="outlined"
        size="small"
        onClick={() =>
          void copyText(email, '이메일을 복사했어요. 선생님에게 보내 주세요')
        }
      >
        복사
      </Button>
    </div>
    <p className="text-gray-8 mt-content-gap text-sm break-keep">
      선생님이 이메일로 초대할 때 알려 주세요.
    </p>
  </div>
);
