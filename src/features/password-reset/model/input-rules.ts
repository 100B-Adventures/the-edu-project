/**
 * 보내기 전 검사. 비밀번호 규칙은 서버(PasswordResetService, 선생님 초대 가입과 같은 규칙)를 그대로 옮긴다.
 * 서버가 다시 검사하므로 여기는 "어디가 틀렸는지"를 칸 아래에 바로 알리는 몫이다.
 */
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 64;
/** 서버의 암호화(BCrypt)가 받는 길이. 한글은 한 글자가 3바이트다. */
const PASSWORD_MAX_BYTES = 72;
const EMAIL_MAX = 254;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[@$!%*#?&])/;

export const isValidEmail = (email: string) =>
  email.length <= EMAIL_MAX && EMAIL_PATTERN.test(email);

export const isValidCode = (code: string) => /^\d{6}$/.test(code);

/** 규칙에 맞으면 null, 아니면 칸 아래에 보일 까닭. */
export const passwordError = (password: string): string | null => {
  if (password.length < PASSWORD_MIN) return '8자 이상으로 만들어 주세요';
  if (/\s/.test(password)) return '빈칸은 쓸 수 없어요';
  if (!PASSWORD_PATTERN.test(password))
    return '영문 대문자, 소문자, 숫자, 특수문자를 모두 넣어 주세요';
  if (
    password.length > PASSWORD_MAX ||
    new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES
  )
    return '비밀번호가 너무 길어요. 더 짧게 만들어 주세요';
  return null;
};
