import { PhotoShrinkError } from '@/features/unit-note/lib/draft-photo';
import {
  NOTE_CONFLICT_MESSAGE,
  isNoteVersionConflict,
} from '@/features/unit-note/model/note-version-conflict';
import {
  InkTooLargeError,
  PhotoLoadError,
  PhotoUploadError,
} from '@/shared/components/drawing';
import { rejectionReason } from '@/shared/lib/is-globally-notified';

/** 노트 저장이 막힌 이유: 사진 때문이거나 서버가 거절하며 알려 준 것. 없으면 화면 문구를 쓴다. */
export const saveFailureReason = (error: unknown): string | undefined =>
  isNoteVersionConflict(error)
    ? NOTE_CONFLICT_MESSAGE
    : error instanceof PhotoShrinkError ||
        error instanceof InkTooLargeError ||
        error instanceof PhotoLoadError ||
        error instanceof PhotoUploadError
      ? error.message
      : rejectionReason(error);
