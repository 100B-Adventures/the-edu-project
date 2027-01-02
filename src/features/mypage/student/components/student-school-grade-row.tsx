'use client';

import { FormEvent, useEffect, useState } from 'react';

import type { FrontendStudentBasicInfo } from '@/entities/student';
import {
  useStudentBasicInfo,
  useUpdateStudentBasicInfo,
} from '@/features/mypage/common/hooks/student/use-basic-info';
import {
  Button,
  Dialog,
  Input,
  Select,
  StatusBadge,
} from '@/shared/components/ui';
import { Building2 } from 'lucide-react';

import { RowIcon } from './row-icon';

type SchoolLevel = NonNullable<FrontendStudentBasicInfo['schoolLevel']>;

const SCHOOL_LEVEL_OPTIONS: Array<{ value: SchoolLevel; label: string }> = [
  { value: 'ELEMENTARY', label: '초등학교' },
  { value: 'MIDDLE', label: '중학교' },
  { value: 'HIGH', label: '고등학교' },
  { value: 'OTHER', label: '기타' },
];

const SCHOOL_LEVEL_SHORT_LABEL: Record<SchoolLevel, string> = {
  ELEMENTARY: '초',
  MIDDLE: '중',
  HIGH: '고',
  OTHER: '기타',
};

const getGradeOptions = (level: SchoolLevel | null): number[] => {
  if (level === 'ELEMENTARY') return [1, 2, 3, 4, 5, 6];
  if (level === 'MIDDLE' || level === 'HIGH') return [1, 2, 3];
  return [];
};

/** 이름 아래 한 줄에 쓰는 학년(고2). 모르면 빈 글. */
export const formatStudentGrade = ({
  schoolLevel,
  currentGrade,
}: Pick<FrontendStudentBasicInfo, 'schoolLevel' | 'currentGrade'>) =>
  schoolLevel && schoolLevel !== 'OTHER' && currentGrade != null
    ? `${SCHOOL_LEVEL_SHORT_LABEL[schoolLevel]}${currentGrade}`
    : '';

const formatSchoolGrade = (profile: FrontendStudentBasicInfo): string => {
  const schoolName = profile.schoolName?.trim();
  const level = profile.schoolLevel;
  const grade = profile.currentGrade;

  if (!schoolName && !level && grade == null) return '미등록';

  const schoolLabel = schoolName || '학교 미등록';
  if (!level) return schoolLabel;
  if (level === 'OTHER') return `${schoolLabel} · 기타`;
  if (grade == null) return `${schoolLabel} · 학년 미등록`;
  return `${schoolLabel} · ${SCHOOL_LEVEL_SHORT_LABEL[level]}${grade}`;
};

export const StudentSchoolGradeRow = () => {
  const basicInfo = useStudentBasicInfo();
  const updateBasicInfo = useUpdateStudentBasicInfo();
  const [isOpen, setIsOpen] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel | null>(null);
  const [currentGrade, setCurrentGrade] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen || !basicInfo.data) return;
    setSchoolName(basicInfo.data.schoolName ?? '');
    setSchoolLevel(basicInfo.data.schoolLevel);
    setCurrentGrade(basicInfo.data.currentGrade);
  }, [basicInfo.data, isOpen]);

  if (basicInfo.isLoading) {
    return (
      <div className="border-gray-3 min-h-row-min border-t py-3">
        <b className="text-gray-12 block text-sm">학교·학년</b>
        <small className="text-gray-8 text-ui-choice block">
          학교 정보를 불러오는 중이에요.
        </small>
      </div>
    );
  }

  if (basicInfo.isError || !basicInfo.data) {
    return (
      <div className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3">
        <RowIcon icon={Building2} />
        <span className="min-w-0 flex-1">
          <b className="text-gray-12 block text-sm">학교·학년</b>
          <small className="text-system-warning-text text-ui-choice block">
            학교 정보를 불러오지 못했어요.
          </small>
        </span>
        <Button
          variant="outlined"
          size="xsmall"
          onClick={() => void basicInfo.refetch()}
        >
          다시 시도
        </Button>
      </div>
    );
  }

  const profile = basicInfo.data;
  const gradeOptions = getGradeOptions(schoolLevel);
  const canSubmit =
    schoolName.trim().length > 0 &&
    schoolName.trim().length <= 100 &&
    schoolLevel !== null &&
    (schoolLevel === 'OTHER' || currentGrade !== null);

  const handleLevelChange = (value: string) => {
    const nextLevel = value as SchoolLevel;
    setSchoolLevel(nextLevel);
    if (nextLevel === 'OTHER') {
      setCurrentGrade(null);
      return;
    }
    if (!getGradeOptions(nextLevel).includes(currentGrade ?? 0)) {
      setCurrentGrade(null);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || !schoolLevel) return;

    updateBasicInfo.mutate(
      {
        name: profile.name,
        isProfilePublic: profile.isProfilePublic,
        learningGoal: profile.learningGoal ?? '',
        schoolName: schoolName.trim(),
        schoolLevel,
        currentGrade: schoolLevel === 'OTHER' ? null : currentGrade,
      },
      { onSuccess: () => setIsOpen(false) }
    );
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="unstyled"
          className="border-gray-3 min-h-row-min gap-content-gap flex w-full items-center border-t py-3 text-left"
          aria-label="학교·학년 수정"
        >
          <RowIcon icon={Building2} />
          <span className="min-w-0 flex-1">
            <b className="text-gray-12 block text-sm">학교·학년</b>
            <small className="text-gray-8 text-ui-choice block truncate">
              {formatSchoolGrade(profile)}
            </small>
          </span>
          <StatusBadge
            variant="default"
            label="수정"
          />
        </Button>
      </Dialog.Trigger>

      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>학교·학년 수정</Dialog.Title>
          <Dialog.Description className="text-gray-8 text-sm">
            현재 재학 중인 학교와 학년을 입력해 주세요.
          </Dialog.Description>
        </Dialog.Header>

        <form onSubmit={handleSubmit}>
          <Dialog.Body className="gap-content-gap py-section-gap">
            <label className="gap-inline-gap flex flex-col">
              <span className="text-gray-12 text-sm font-bold">학교 이름</span>
              <Input
                value={schoolName}
                maxLength={100}
                onChange={(event) => setSchoolName(event.target.value)}
                placeholder="학교 이름"
                aria-label="학교 이름"
              />
            </label>

            <label className="gap-inline-gap flex flex-col">
              <span className="text-gray-12 text-sm font-bold">학교 구분</span>
              <Select
                value={schoolLevel ?? undefined}
                onValueChange={handleLevelChange}
              >
                <Select.Trigger
                  placeholder="학교 구분 선택"
                  aria-label="학교 구분"
                />
                <Select.Content>
                  {SCHOOL_LEVEL_OPTIONS.map((option) => (
                    <Select.Option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </Select.Option>
                  ))}
                </Select.Content>
              </Select>
            </label>

            {schoolLevel !== 'OTHER' && (
              <label className="gap-inline-gap flex flex-col">
                <span className="text-gray-12 text-sm font-bold">학년</span>
                <Select
                  value={currentGrade?.toString()}
                  onValueChange={(value) => setCurrentGrade(Number(value))}
                  disabled={!schoolLevel}
                >
                  <Select.Trigger
                    placeholder="학년 선택"
                    aria-label="학년"
                  />
                  <Select.Content>
                    {gradeOptions.map((grade) => (
                      <Select.Option
                        key={grade}
                        value={grade.toString()}
                      >
                        {grade}학년
                      </Select.Option>
                    ))}
                  </Select.Content>
                </Select>
              </label>
            )}

            {updateBasicInfo.isError && (
              <p
                className="text-system-warning-text text-sm"
                role="alert"
              >
                학교 정보를 저장하지 못했어요. 입력 내용은 그대로 유지돼요.
              </p>
            )}
          </Dialog.Body>

          <Dialog.Footer>
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="outlined"
                className="flex-1"
              >
                취소
              </Button>
            </Dialog.Close>
            <Button
              type="submit"
              className="flex-1"
              disabled={!canSubmit || updateBasicInfo.isPending}
            >
              {updateBasicInfo.isPending ? '저장 중' : '저장'}
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Content>
    </Dialog>
  );
};
