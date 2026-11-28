import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

const ProgramDayLearningTargetSchema = z.object({
  courseId: z.number().int().positive(),
  studyRoomId: z.number().int().positive(),
  lessonId: z.number().int().positive().nullable(),
  lessonTitle: z.string().min(1).nullable(),
});

export type ProgramDayLearningTarget = z.infer<
  typeof ProgramDayLearningTargetSchema
>;

const ProgramDayLearningContextSchema = ProgramDayLearningTargetSchema.pick({
  courseId: true,
  studyRoomId: true,
});

export type ProgramDayLearningContext = z.infer<
  typeof ProgramDayLearningContextSchema
>;

const getLearningContext = async (
  dayNo: number
): Promise<ProgramDayLearningContext> => {
  const response = await api.private.get(
    `/student/program/days/${dayNo}/learning-context`
  );
  return ProgramDayLearningContextSchema.parse(
    unwrapEnvelope(response, z.unknown())
  );
};

const getLearningTarget = async (
  dayNo: number
): Promise<ProgramDayLearningTarget> => {
  const response = await api.private.get(
    `/student/program/days/${dayNo}/learning-target`
  );
  return ProgramDayLearningTargetSchema.parse(
    unwrapEnvelope(response, z.unknown())
  );
};

export const programDayLearningRepository = {
  getLearningContext,
  getLearningTarget,
};
