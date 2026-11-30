import { z } from 'zod';

const NullableProfileImageUrlSchema = z
  .string()
  .nullable()
  .optional()
  .transform((value) => value ?? null);

// ADMIN, MEMBER 제외
const ProfileRoleSchema = z.enum([
  'ROLE_TEACHER',
  'ROLE_STUDENT',
  'ROLE_PARENT',
]);

const TeacherProfileSchema = z.object({
  name: z.string(),
  // 공개 프로필 응답에서 이메일은 제거됐다 (감사 S-0). 구버전 서버 호환을 위해 optional 로 둔다.
  email: z.string().email().nullish(),
  profileImageUrl: NullableProfileImageUrlSchema,
  desc: z.string(),
  teacherNoteCount: z.number().int(),
  studentCount: z.number().int(),
  reviewCount: z.number().int(),
});

const StudentProfileSchema = z.object({
  name: z.string(),
  // 공개 프로필 응답에서 이메일은 제거됐다 (감사 S-0). 구버전 서버 호환을 위해 optional 로 둔다.
  email: z.string().email().nullish(),
  profileImageUrl: NullableProfileImageUrlSchema,
  desc: z.string(),
});

// 보호자 응답은 필드가 가장 적어서 유니온의 마지막 갈래다.
// strict 가 없으면 이메일이 선택값이 된 뒤로는 `{name}` 만 요구하게 되어,
// 손상된 강사·학생 응답이 보호자로 잘못 통과하며 나머지 필드가 조용히 잘린다.
// 여분 키를 거부해서 그 갈래를 닫는다 (교차 리뷰 gpt-codex 지적).
const ParentProfileSchema = z
  .object({
    name: z.string(),
    // 공개 프로필 응답에서 이메일은 제거됐다 (감사 S-0). 구버전 서버 호환을 위해 optional 로 둔다.
    email: z.string().email().nullish(),
    profileImageUrl: NullableProfileImageUrlSchema,
  })
  .strict();

export const base = {
  role: ProfileRoleSchema,
  teacher: TeacherProfileSchema,
  student: StudentProfileSchema,
  parent: ParentProfileSchema,
};
