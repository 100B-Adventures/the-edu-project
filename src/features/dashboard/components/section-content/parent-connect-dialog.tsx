import { useState } from 'react';

import type { ConnectSearchMemberDTO } from '@/entities/connect';
import type { ParentDashboardConnectedStudentListDTO } from '@/entities/parent';
import { Button } from '@/shared/components/ui';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { classifyConnectionError, handleApiError } from '@/shared/lib/errors';
import { CircleAlert, XIcon } from 'lucide-react';

import { useCreateConnection } from '../../connect/hooks/use-connection';
import { ConnectTagInput } from './parent-connect-tag-input';

interface ConnectDialogProps {
  connectedStudents: ParentDashboardConnectedStudentListDTO;
  pendingStudentEmails: string[];
  onOpenChange: (open: boolean) => void;
  open?: boolean;
}

export const ConnectDialog = ({
  connectedStudents,
  pendingStudentEmails,
  onOpenChange,
  open,
}: ConnectDialogProps) => {
  const [input, setInput] = useState('');
  const [selectedMember, setSelectedMember] =
    useState<ConnectSearchMemberDTO | null>(null);

  const { mutate, isPending } = useCreateConnection();

  const resetConnectionInput = () => {
    setInput('');
    setSelectedMember(null);
  };

  const handleSave = () => {
    if (!selectedMember) return;

    mutate(selectedMember.email, {
      onSuccess: () => {
        resetConnectionInput();
        onOpenChange(false);
      },
      onError: (error) => {
        handleApiError(error, classifyConnectionError, {
          // DUPLICATE_CONNECTION_REQUEST, CONNECTION_LIMIT_EXCEEDED_*, INVALID_CONNECTION_RELATION, MEMBER_NOT_EXIST
          onField: () => {
            resetConnectionInput();
          },
          // 요청 상태가 서버와 달라졌을 때 stale UI 정리
          onContext: () => {
            resetConnectionInput();
            onOpenChange(false);
          },
        });
      },
    });
  };

  return (
    <Dialog
      isOpen={open}
      onOpenChange={onOpenChange}
    >
      <Dialog.Content className="w-149.5">
        <Dialog.Header className="flex-row items-center justify-between">
          <Dialog.Title>학생 연결하기</Dialog.Title>
          <Dialog.Close
            asChild
            aria-label="닫기"
          >
            <UnstyledButton
              variant="unstyled"
              size="none"
              type="button"
              className="flex size-6 cursor-pointer items-center justify-center"
            >
              <XIcon size={24} />
            </UnstyledButton>
          </Dialog.Close>
        </Dialog.Header>
        <Dialog.Body className="mt-6 flex flex-col gap-3">
          <ConnectTagInput
            connectedStudents={connectedStudents}
            pendingStudentEmails={pendingStudentEmails}
            input={input}
            setInput={setInput}
            selectedMember={selectedMember}
            onSelectMember={setSelectedMember}
            onClearMember={() => setSelectedMember(null)}
            placeholder="연결할 학생의 이메일 전체를 입력해보세요"
          />
          <div className="font-label-heading text-text-sub2 flex items-center gap-2">
            <CircleAlert size={22} /> 학생이 보호자 연결을 수락하면 학습 현황을
            확인할 수 있습니다.
          </div>
        </Dialog.Body>
        <Dialog.Footer className="mt-6 justify-end">
          <Button
            className="w-30"
            size="xsmall"
            onClick={handleSave}
            disabled={!selectedMember || isPending}
          >
            신청하기
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
};
