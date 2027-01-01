import type { AlimtalkConsentInput } from '@/entities/alimtalk-consent';
import type { Role } from '@/entities/member';

export type LoginBody = {
  email: string;
  password: string;
};

export type CheckEmailDuplicateBody = {
  email: string;
};

export type VerifyCodeBody = {
  email: string;
  code: string;
};

export type SignUpBody = {
  email: string;
  password: string;
  name: string;
  agreeServiceTerms: boolean;
  agreeMarketing: boolean;
  agreeAgeCheck: boolean;
  agreePrivacyTerms: boolean;
  phoneNumber: string;
  role: Role;
};

export type UpdateProfileBody = {
  name: string;
  role: Role;
  /** 생략 = 번호 없이 가입. 학부모는 넣지 않는다. */
  alimtalk?: AlimtalkConsentInput;
};

export type CheckPhoneNumberDuplicateQuery = {
  phoneNumber: string;
};
