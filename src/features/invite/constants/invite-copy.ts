/** 수업 초대장의 상태 글. 시안 3.1.12 screens/invite.html 의 ER 표와 같은 글이다. */
export const INVITE_COPY = {
  off: {
    title: '쓸 수 없는 링크예요',
    description: '선생님에게 새 링크를 받아 주세요.',
    image: '/invite/img_connection_error.png',
  },
  full: {
    title: '지금은 자리가 없어요',
    description:
      '선생님에게 알려 주세요. 자리가 나면 이 링크로 다시 참여할 수 있어요.',
    image: '/invite/img_invite_fail.png',
  },
  closed: {
    title: '끝난 수업이에요',
    description: '선생님에게 새 수업 링크를 받아 주세요.',
    image: '/invite/img_invite_fail.png',
  },
  role: {
    title: '학생 계정으로 열어야 해요',
    description: '학생 계정으로 로그인한 뒤 링크를 다시 열어 주세요.',
    image: '/invite/img_invite_fail.png',
  },
  net: {
    title: '초대장을 불러오지 못했어요',
    description: '인터넷 연결을 확인해 주세요.',
    image: '/invite/img_connection_error.png',
  },
  session: {
    title: '로그인 상태를 확인하지 못했어요',
    description: '인터넷 연결을 확인해 주세요.',
    image: '/invite/img_connection_error.png',
  },
  lost: {
    title: '받았던 초대 링크를 다시 열어 주세요',
    description: '',
    image: '/invite/img_invite_fail.png',
  },
  revoked: {
    title: '이용이 정지된 계정이에요',
    description: '다른 계정이 있으면 그 계정으로 로그인해 주세요.',
    image: '/invite/img_invite_fail.png',
  },
  in: {
    title: '이미 참여 중인 수업이에요',
    description: '',
    image: '/auth/auth-main.png',
  },
} as const;
