'use client';

import { useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { handwritingRepository } from '@/entities/handwriting';
import { useOpenChallengeListQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import { useImportProblemsMutation } from '@/features/review/hooks/use-review';
import { Button, Dialog, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { useQuery } from '@tanstack/react-query';
import { Camera, GraduationCap, Share2, Users } from 'lucide-react';

import { importSourcesApi } from '../../api/import-sources-api';

type Source = 'cam' | 't' | 'c' | 'sh';

const SOURCES: Array<{
  key: Source;
  label: string;
  hint: string;
  Icon: typeof Camera;
}> = [
  {
    key: 'cam',
    label: '사진으로 올리기',
    hint: '풀 문제·푼 문제',
    Icon: Camera,
  },
  {
    key: 't',
    label: '선생님이 올린 문제',
    hint: '내 방 수업노트',
    Icon: GraduationCap,
  },
  {
    key: 'c',
    label: '커뮤니티 문제',
    hint: '다른 학생이 고민 중',
    Icon: Users,
  },
  {
    key: 'sh',
    label: '내가 고민한 문제 나누기',
    hint: '커뮤니티에 올리기',
    Icon: Share2,
  },
];

/**
 * 문제 가져오기 창(시안 notes.html:137-139·171-178, 열기 :153·:166·:183).
 * 출처 버튼 / 목록 / 닫기. 사진은 기존 가져오기 API(PHOTO), 커뮤니티 문제는 기존 공개 목록을 쓴다.
 * 선생님이 올린 문제는 GET /api/student/import-sources?kind=TEACHER(NB-12).
 */
export const ProblemImportDialog = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  const [source, setSource] = useState<Source>('cam');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importMutation = useImportProblemsMutation();
  const router = useRouter();
  const community = useOpenChallengeListQuery({});
  const teacher = useQuery({
    queryKey: ['unit-note', 'import-sources', 'TEACHER'],
    queryFn: () => importSourcesApi.teacherProblems(),
    enabled: isOpen && source === 't',
    retry: 1,
  });

  const handlePhotos = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 4);
    event.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.map((file) => handwritingRepository.uploadImportPhoto(file))
      );
      const result = await importMutation.mutateAsync({
        channel: 'PHOTO',
        photoMediaIds: uploaded.map((item) => item.mediaAssetId),
        photoSha256: uploaded.map((item) => item.sha256),
      });
      showBottomToast(
        result.created.length > 0
          ? `풀이노트에 ${result.created.length}문제를 넣었어요.`
          : '이미 가져온 문제예요.'
      );
      onClose();
      // A121 시안 notes.html:176 — 가져온 뒤 바로 풀이로 이어진다.
      const first = result.created[0];
      if (first) {
        router.push(
          PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(first.wrongAnswerId)
        );
      }
    } catch {
      showBottomToast('사진을 넣지 못했어요. 다시 시도해 주세요.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Content
        className="max-w-dialog-sm p-card-pad gap-4"
        data-testid="problem-import-dialog"
      >
        <Dialog.Header>
          <Dialog.Title>문제 가져오기</Dialog.Title>
          <Dialog.Description className="sr-only">
            출처를 골라 풀이노트로 넣어요
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body className="gap-3">
          <div
            className="gap-inline-gap grid grid-cols-1 sm:grid-cols-4"
            role="group"
            aria-label="출처"
          >
            {SOURCES.map(({ key, label, hint, Icon }) => (
              <Button
                key={key}
                variant="unstyled"
                aria-pressed={source === key}
                onClick={() => setSource(key)}
                data-testid={`problem-import-src-${key}`}
                className={`min-h-touch-min rounded-card flex flex-col items-start gap-1 border p-3 text-left ${
                  source === key
                    ? 'border-orange-9 bg-orange-1'
                    : 'border-line-line1 bg-white'
                }`}
              >
                <Icon
                  size={22}
                  aria-hidden="true"
                />
                <span className="font-body2-heading">{label}</span>
                <span className="font-caption-normal text-gray-9">{hint}</span>
              </Button>
            ))}
          </div>
          {source === 'cam' && (
            <div className="gap-inline-gap flex flex-col">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-label="사진 고르기"
                data-testid="problem-import-file"
                onChange={(event) => void handlePhotos(event)}
              />
              <Button
                variant="outlined"
                isLoading={uploading}
                loadingText="올리는 중"
                onClick={() => fileRef.current?.click()}
                data-testid="problem-import-pick"
              >
                <Camera
                  size={18}
                  aria-hidden="true"
                />
                사진 찍기 · 앨범에서 고르기
              </Button>
            </div>
          )}
          {source === 't' && (
            <ul
              className="gap-inline-gap flex max-h-72 flex-col overflow-auto"
              data-testid="problem-import-teacher-list"
            >
              {(teacher.data ?? []).map((item) => (
                <li
                  key={item.problemId}
                  className="border-line-line1 rounded-card gap-content-gap flex items-center border p-2"
                >
                  <b className="font-body2-heading min-w-0 flex-1 truncate">
                    {item.title || '제목 없는 문제'}
                  </b>
                  {item.challengeId !== null && (
                    <Button
                      asChild
                      size="small"
                      variant="outlined"
                    >
                      <Link href={`/open-challenge/${item.challengeId}`}>
                        풀이노트로
                      </Link>
                    </Button>
                  )}
                </li>
              ))}
              {teacher.isSuccess && teacher.data.length === 0 && (
                <li className="font-body2-normal text-gray-9">
                  선생님이 올린 문제가 아직 없어요.
                </li>
              )}
            </ul>
          )}
          {source === 'c' && (
            <ul
              className="gap-inline-gap flex max-h-72 flex-col overflow-auto"
              data-testid="problem-import-list"
            >
              {(community.data ?? []).slice(0, 8).map((item) => (
                <li
                  key={item.id}
                  className="border-line-line1 rounded-card gap-content-gap flex items-center border p-2"
                >
                  <span className="min-w-0 flex-1">
                    <b className="font-body2-heading block truncate">
                      {item.title}
                    </b>
                    <small className="font-caption-normal text-gray-9">
                      {item.participantCount}명이 고민 중
                    </small>
                  </span>
                  <Button
                    asChild
                    size="small"
                    variant="outlined"
                  >
                    <Link href={`/open-challenge/${item.id}`}>풀이노트로</Link>
                  </Button>
                </li>
              ))}
              {community.isSuccess && community.data.length === 0 && (
                <li className="font-body2-normal text-gray-9">
                  지금 가져올 문제가 없어요.
                </li>
              )}
            </ul>
          )}
          {source === 'sh' && (
            <Button
              asChild
              variant="outlined"
            >
              <Link href="/community/notes/new">내 풀이노트에서 고르기</Link>
            </Button>
          )}
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close asChild>
            <Button
              variant="outlined"
              className="flex-1"
              data-testid="problem-import-close"
            >
              닫기
            </Button>
          </Dialog.Close>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
};
