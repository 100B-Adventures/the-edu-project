import { Control, useWatch } from 'react-hook-form';

import { StudyRoomDetail, StudyRoomFormValues } from '@/features/study-rooms';
import {
  parseEditorContent,
  prepareContentForSave,
  transformContentForSave,
} from '@/shared/components/editor';
import { settleUploads } from '@/shared/components/editor/utils';

type UseCanSubmitEditParams = {
  control: Control<StudyRoomFormValues>;
  mode: 'create' | 'edit';
  data?: StudyRoomDetail;
  initialCharacteristic: StudyRoomFormValues['characteristic'];
};

const parseCharacteristic = (value: unknown) =>
  parseEditorContent(
    typeof value === 'string' ? value : JSON.stringify(value ?? '')
  );

/** 바뀐 것이 있는지 비교할 때. 렌더 중에도 불려 올리는 중이어도 막지 않는다. */
export const serializeCharacteristic = (value: unknown) =>
  JSON.stringify(
    transformContentForSave(settleUploads(parseCharacteristic(value))).content
  );

/** 서버로 보낼 값. 올리는 중이면 알리고 던진다. */
export const characteristicForSubmit = (value: unknown) =>
  prepareContentForSave(parseCharacteristic(value)).contentString;

export const normalizeModalityToForm = (
  modality: string | undefined
): StudyRoomFormValues['modality'] | undefined => {
  if (!modality) return undefined;
  return modality === 'OFFLINE' ? 'OFFLINE' : 'ONLINE';
};

export const normalizeClassFormToForm = (
  classForm: string | undefined
): StudyRoomFormValues['classForm'] | undefined => {
  if (!classForm) return undefined;
  return classForm === 'ONE_ON_ONE' ? 'ONE_ON_ONE' : 'ONE_TO_MANY';
};

export const useCanSubmitEdit = ({
  control,
  mode,
  data,
  initialCharacteristic,
}: UseCanSubmitEditParams) => {
  const watchedValues = useWatch({ control });

  if (mode !== 'edit' || !data) {
    return false;
  }

  return (
    (watchedValues.name ?? '') !== (data.name ?? '') ||
    (watchedValues.description ?? '') !== (data.description ?? '') ||
    serializeCharacteristic(watchedValues.characteristic) !==
      serializeCharacteristic(initialCharacteristic) ||
    watchedValues.visibility !== data.visibility ||
    normalizeModalityToForm(watchedValues.modality) !==
      normalizeModalityToForm(data.modality) ||
    normalizeClassFormToForm(watchedValues.classForm) !==
      normalizeClassFormToForm(data.classForm) ||
    watchedValues.subjectType !== data.subjectType ||
    watchedValues.schoolInfo?.schoolLevel !== data.schoolInfo.schoolLevel ||
    watchedValues.schoolInfo?.grade !== data.schoolInfo.grade
  );
};
