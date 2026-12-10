import { memberKeys } from '@/entities/member';
import {
  UpdateStudentBasicInfoPayload,
  repository,
  studentKeys,
} from '@/entities/student';
import { useMemberStore } from '@/store';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * [GET] 학생 기본 정보 조회
 */
export const useStudentBasicInfo = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: studentKeys.mypage.basicInfo(),
    queryFn: () => repository.mypage.basicInfo.getBasicInfo(),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });

/**
 * [PATCH] 학생 기본 정보 변경
 */
export const useUpdateStudentBasicInfo = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (basicInfo: UpdateStudentBasicInfoPayload) =>
      repository.mypage.basicInfo.updateBasicInfo(basicInfo),
    onSuccess: (_, basicInfo) => {
      const { member, setMember } = useMemberStore.getState();

      if (member) {
        setMember({
          ...member,
          name: basicInfo.name,
        });
      }
      // 저장이 200 이면 화면을 바로 새 값으로 바꾼다. 다시 읽어 오는 사이에 스위치가 옛 값으로 보이지 않게 한다(QA N-6).
      queryClient.setQueryData(
        studentKeys.mypage.basicInfo(),
        (old: unknown) =>
          old && typeof old === 'object'
            ? {
                ...old,
                name: basicInfo.name,
                isProfilePublic: basicInfo.isProfilePublic,
                profilePublicKorean: basicInfo.isProfilePublic
                  ? '공개'
                  : '비공개',
                learningGoal: basicInfo.learningGoal,
              }
            : old
      );
      queryClient.invalidateQueries({
        queryKey: studentKeys.mypage.basicInfo(),
      });
      queryClient.invalidateQueries({
        queryKey: memberKeys.info(),
      });
    },
  });
};
